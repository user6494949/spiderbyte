#include "TraversalComponent.h"
#include "DonCharacter.h"

#include "CableComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Materials/MaterialInterface.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Engine/World.h"

UTraversalComponent::UTraversalComponent()
{
	PrimaryComponentTick.bCanEverTick = true;
	PrimaryComponentTick.TickGroup = TG_PostPhysics;
}

void UTraversalComponent::BeginPlay()
{
	Super::BeginPlay();
	Don = Cast<ADonCharacter>(GetOwner());
	check(Don);
	Move = Don->GetCharacterMovement();
	// Run after character movement so the rope constraint corrects the final position.
	AddTickPrerequisiteComponent(Move);

	Line = NewObject<UCableComponent>(Don, TEXT("ByteLine"));
	Line->SetupAttachment(Don->GetMesh(), HandSocket);
	Line->RegisterComponent();
	Line->bAttachEnd = false;
	Line->CableWidth = 1.6f;
	Line->NumSegments = 12;
	Line->NumSides = 6;
	Line->SolverIterations = 2;
	Line->bEnableStiffness = true;
	Line->SetCastShadow(false);
	if (LineMaterial) Line->SetMaterial(0, LineMaterial);
	Line->SetVisibility(false);
}

// ---------------------------------------------------------------- Swing
bool UTraversalComponent::FindAnchor(FVector& OutAnchor) const
{
	const FVector P = Don->GetActorLocation();
	FVector Fwd = Don->GetCameraForward().GetSafeNormal2D();
	const FVector Vel2D = Move->Velocity.GetSafeNormal2D();
	if (Move->Velocity.Size2D() > 400.f) Fwd = (Fwd * 0.6f + Vel2D * 0.4f).GetSafeNormal();
	const FVector Right = FVector::CrossProduct(FVector::UpVector, Fwd);

	FCollisionQueryParams Params(SCENE_QUERY_STAT(ByteLineAnchor), false, Don);
	float BestScore = -FLT_MAX;
	bool bFound = false;

	// Fan of probes ahead and above; prefer anchors in front, at a comfortable length.
	for (int32 Side = -3; Side <= 3; ++Side)
	{
		for (int32 Tier = 0; Tier < 3; ++Tier)
		{
			const FVector Dir = (Fwd * SearchForward + Right * (Side * 700.f) + FVector::UpVector * (SearchUp + Tier * 900.f)).GetSafeNormal();
			FHitResult Hit;
			if (!GetWorld()->LineTraceSingleByChannel(Hit, P, P + Dir * MaxRopeLength, ECC_Visibility, Params)) continue;
			if (Hit.ImpactPoint.Z < P.Z + MinAnchorHeight || Hit.Distance < MinRopeLength) continue;

			const float Score = FVector::DotProduct(Dir, Fwd) * 2.f
				- FMath::Abs(Hit.Distance - 3000.f) / 3000.f
				- FMath::Abs(Side) * 0.15f;
			if (Score > BestScore) { BestScore = Score; OutAnchor = Hit.ImpactPoint; bFound = true; }
		}
	}
	return bFound;
}

void UTraversalComponent::StartSwing()
{
	if (State == ETraversalState::Zipping) return;
	FVector A;
	if (!FindAnchor(A)) return;
	if (State == ETraversalState::WallRunning) { Move->SetMovementMode(MOVE_Falling); }
	Anchor = A;
	RopeLength = FMath::Clamp(FVector::Dist(Don->GetActorLocation(), A) * 0.94f, MinRopeLength, MaxRopeLength);
	State = ETraversalState::Swinging;
	if (Move->IsMovingOnGround()) Move->SetMovementMode(MOVE_Falling);
	Line->SetVisibility(true);
}

void UTraversalComponent::EndSwing(bool bWithBoost)
{
	if (State != ETraversalState::Swinging) return;
	State = ETraversalState::None;
	Line->SetVisibility(false);
	if (bWithBoost)
	{
		FVector V = Move->Velocity;
		V += V.GetSafeNormal() * FMath::Min(ReleaseBoost, V.Size() * 0.15f);
		V.Z += ReleaseLift;
		Move->Velocity = V;
	}
}

void UTraversalComponent::TickSwing(float Dt)
{
	if (Move->IsMovingOnGround()) { EndSwing(false); return; }

	const FVector P = Don->GetActorLocation();
	FVector ToDon = P - Anchor;
	const float Dist = ToDon.Size();
	const FVector N = ToDon / FMath::Max(Dist, 1.f);

	RopeLength = FMath::Max(MinRopeLength, RopeLength - ReelInSpeed * Dt);

	FVector V = Move->Velocity;
	// Player pumps the swing: input + slight pull along the camera direction.
	V += (Don->GetWishDirection() * PumpAcceleration + Don->GetCameraForward().GetSafeNormal2D() * PumpAcceleration * 0.35f) * Dt;

	if (Dist > RopeLength)
	{
		const float Radial = FVector::DotProduct(V, N);
		if (Radial > 0.f) V -= N * Radial; // taut rope removes outward velocity
		Don->SetActorLocation(Anchor + N * RopeLength, true);
	}
	Move->Velocity = V.GetClampedToMaxSize(MaxSwingSpeed);

	const FVector Right = FVector::CrossProduct(FVector::UpVector, V.GetSafeNormal2D());
	SwingLean = FMath::FInterpTo(SwingLean, FMath::Clamp(FVector::DotProduct(-N, Right), -1.f, 1.f), Dt, 6.f);

	// Past the top of the arc: let go automatically, like a real pendulum release.
	if (P.Z > Anchor.Z - 150.f) EndSwing(true);
}

// ---------------------------------------------------------------- Wall run
bool UTraversalComponent::TraceWall(const FVector& Direction, FHitResult& OutHit) const
{
	const FVector P = Don->GetActorLocation();
	const float R = Don->GetCapsuleComponent()->GetScaledCapsuleRadius();
	FCollisionQueryParams Params(SCENE_QUERY_STAT(WallRun), false, Don);
	const bool bHit = GetWorld()->SweepSingleByChannel(OutHit, P, P + Direction * (R + WallDetectDistance), FQuat::Identity,
		ECC_Visibility, FCollisionShape::MakeSphere(R * 0.8f), Params);
	return bHit && FMath::Abs(OutHit.ImpactNormal.Z) < 0.3f;
}

void UTraversalComponent::TryStartWallRun()
{
	if (WallRunCooldown > 0.f || Don->GetMoveInput().Y < 0.5f) return;
	const FVector Dir = Don->GetWishDirection().GetSafeNormal();
	if (Dir.IsNearlyZero()) return;
	const bool bFastOnGround = Move->IsMovingOnGround() && Move->Velocity.Size2D() > 500.f;
	if (!Move->IsFalling() && !bFastOnGround) return;

	FHitResult Hit;
	if (!TraceWall(Dir, Hit)) return;
	WallNormal = Hit.ImpactNormal.GetSafeNormal2D();
	State = ETraversalState::WallRunning;
	Move->SetMovementMode(MOVE_Flying);
	Don->SetActorRotation((-WallNormal).Rotation());
}

void UTraversalComponent::TickWallRun(float Dt)
{
	FHitResult Hit;
	if (Don->GetMoveInput().Y < 0.3f)
	{
		State = ETraversalState::None;
		Move->SetMovementMode(MOVE_Falling);
		WallRunCooldown = 0.4f;
		return;
	}
	if (!TraceWall(-WallNormal, Hit))
	{
		// Crested the wall: vault up and over onto the roof.
		State = ETraversalState::None;
		Move->SetMovementMode(MOVE_Falling);
		Don->LaunchCharacter(-WallNormal * 550.f + FVector(0, 0, 750.f), true, true);
		return;
	}
	WallNormal = Hit.ImpactNormal.GetSafeNormal2D();
	const FVector Wish = Don->GetWishDirection();
	const FVector Along = Wish - WallNormal * FVector::DotProduct(Wish, WallNormal);
	Move->Velocity = FVector::UpVector * WallRunSpeed + Along * 650.f - WallNormal * 120.f;
	Don->SetActorRotation(FMath::RInterpTo(Don->GetActorRotation(), (-WallNormal).Rotation(), Dt, 12.f));
}

bool UTraversalComponent::TryWallJump()
{
	if (State != ETraversalState::WallRunning) return false;
	State = ETraversalState::None;
	Move->SetMovementMode(MOVE_Falling);
	WallRunCooldown = 0.35f;
	Don->LaunchCharacter(WallNormal * 1150.f + FVector(0, 0, 950.f), true, true);
	return true;
}

// ---------------------------------------------------------------- Zip
void UTraversalComponent::TryZip()
{
	const FVector Start = Don->FollowCameraLocation();
	const FVector Dir = Don->GetCameraForward();
	FCollisionQueryParams Params(SCENE_QUERY_STAT(Zip), false, Don);
	FHitResult Hit;
	if (!GetWorld()->LineTraceSingleByChannel(Hit, Start, Start + Dir * ZipRange, ECC_Visibility, Params)) return;

	// Look for a ledge just above the hit: zip to the roof edge instead of the wall face.
	FHitResult Ledge;
	const FVector Probe = Hit.ImpactPoint - Hit.ImpactNormal * 60.f;
	bZipToLedge = GetWorld()->LineTraceSingleByChannel(Ledge, Probe + FVector(0, 0, 450.f), Probe, ECC_Visibility, Params)
		&& Ledge.ImpactNormal.Z > 0.7f;
	ZipTarget = bZipToLedge ? Ledge.ImpactPoint + FVector(0, 0, 110.f) : Hit.ImpactPoint + Hit.ImpactNormal * 70.f;

	EndSwing(false);
	State = ETraversalState::Zipping;
	Anchor = ZipTarget;
	Move->SetMovementMode(MOVE_Flying);
	Line->SetVisibility(true);
}

void UTraversalComponent::TickZip(float Dt)
{
	const FVector To = ZipTarget - Don->GetActorLocation();
	if (To.Size() < 160.f)
	{
		State = ETraversalState::None;
		Line->SetVisibility(false);
		Move->SetMovementMode(MOVE_Falling);
		Don->LaunchCharacter(FVector(0, 0, bZipToLedge ? 800.f : 300.f) + Don->GetCameraForward().GetSafeNormal2D() * 350.f, true, true);
		return;
	}
	Move->Velocity = To.GetSafeNormal() * ZipSpeed;
}

// ---------------------------------------------------------------- Common
void UTraversalComponent::OnLanded()
{
	if (State == ETraversalState::Swinging) EndSwing(false);
}

void UTraversalComponent::CancelAll()
{
	State = ETraversalState::None;
	Line->SetVisibility(false);
	Move->SetMovementMode(MOVE_Falling);
}

void UTraversalComponent::UpdateLine()
{
	if (!Line->IsVisible()) return;
	Line->EndLocation = Line->GetComponentTransform().InverseTransformPosition(Anchor);
	Line->CableLength = FVector::Dist(Line->GetComponentLocation(), Anchor) * 0.97f;
}

void UTraversalComponent::TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);
	WallRunCooldown -= DeltaTime;

	switch (State)
	{
	case ETraversalState::Swinging:    TickSwing(DeltaTime);   break;
	case ETraversalState::WallRunning: TickWallRun(DeltaTime); break;
	case ETraversalState::Zipping:     TickZip(DeltaTime);     break;
	default:
		TryStartWallRun();
		// Holding swing chains automatically into the next line on the way down.
		if (State == ETraversalState::None && Don->IsSwingHeld() && Move->IsFalling() && Move->Velocity.Z < -200.f) StartSwing();
		SwingLean = FMath::FInterpTo(SwingLean, 0.f, DeltaTime, 4.f);
		break;
	}
	UpdateLine();
}
