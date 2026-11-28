#include "CombatComponent.h"
#include "DonCharacter.h"
#include "GlitchDrone.h"
#include "TraversalComponent.h"

#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Animation/AnimInstance.h"
#include "Components/SkeletalMeshComponent.h"
#include "TimerManager.h"

UCombatComponent::UCombatComponent()
{
	PrimaryComponentTick.bCanEverTick = true;
}

void UCombatComponent::BeginPlay()
{
	Super::BeginPlay();
	Don = Cast<ADonCharacter>(GetOwner());
}

AGlitchDrone* UCombatComponent::FindTarget(float Range, float MinFacing) const
{
	const FVector P = Don->GetActorLocation();
	const FVector Fwd = Don->GetCameraForward();
	AGlitchDrone* Best = nullptr;
	float BestScore = -FLT_MAX;
	for (TActorIterator<AGlitchDrone> It(GetWorld()); It; ++It)
	{
		if (!It->IsAlive()) continue;
		const FVector To = It->GetActorLocation() - P;
		const float Dist = To.Size();
		if (Dist > Range) continue;
		const float Facing = FVector::DotProduct(To.GetSafeNormal(), Fwd);
		if (Facing < MinFacing) continue;
		const float Score = Facing * 1.5f - Dist / Range;
		if (Score > BestScore) { BestScore = Score; Best = *It; }
	}
	return Best;
}

void UCombatComponent::PlayMontage(UAnimMontage* Montage)
{
	if (!Montage) return;
	if (UAnimInstance* Anim = Don->GetMesh()->GetAnimInstance()) Anim->Montage_Play(Montage, 1.1f);
}

void UCombatComponent::Attack()
{
	if (Cooldown > 0.f) return;
	Cooldown = 0.24f;
	AGlitchDrone* Target = FindTarget(LockOnRange, -0.2f);
	if (!Target) { PlayMontage(StrikeMontages.Num() ? StrikeMontages[0].Get() : nullptr); return; }

	if (FVector::Dist(Target->GetActorLocation(), Don->GetActorLocation()) > MeleeRange)
	{
		LungeTarget = Target;
		bLunging = true;
		Don->Traversal->EndSwing(false);
		Don->GetCharacterMovement()->SetMovementMode(MOVE_Flying);
		return;
	}
	Strike(Target);
}

void UCombatComponent::Strike(AGlitchDrone* Target)
{
	++Combo;
	ComboTimer = 2.2f;
	const bool bFinisher = (Combo % 4) == 0;

	if (StrikeMontages.Num()) PlayMontage(StrikeMontages[(Combo - 1) % StrikeMontages.Num()]);
	Don->SetActorRotation(FRotator(0.f, (Target->GetActorLocation() - Don->GetActorLocation()).Rotation().Yaw, 0.f));

	UGameplayStatics::ApplyDamage(Target, bFinisher ? 2.f : 1.f, Don->GetController(), Don, UDamageType::StaticClass());
	FVector Knock = (Target->GetActorLocation() - Don->GetActorLocation()).GetSafeNormal();
	Knock.Z = 0.3f;
	Target->Knockback(Knock.GetSafeNormal() * (bFinisher ? 2400.f : 900.f));
	Don->AddFocus(bFinisher ? 14.f : 8.f);

	// Keep Don airborne during aerial combos (a key part of the "flow" feel).
	UCharacterMovementComponent* Move = Don->GetCharacterMovement();
	if (!Move->IsMovingOnGround()) Move->Velocity.Z = FMath::Max(Move->Velocity.Z, bFinisher ? 700.f : 300.f);

	// Tiny hit-stop sells impact.
	UGameplayStatics::SetGlobalTimeDilation(this, 0.08f);
	FTimerHandle H;
	GetWorld()->GetTimerManager().SetTimer(H, [W = GetWorld()]() { UGameplayStatics::SetGlobalTimeDilation(W, 1.f); }, 0.004f, false);
}

void UCombatComponent::WebShot()
{
	if (AGlitchDrone* Target = FindTarget(WebRange, 0.3f))
	{
		PlayMontage(WebShotMontage);
		Target->Stun(3.5f);
		Don->AddFocus(4.f);
	}
}

void UCombatComponent::Dodge()
{
	if (DodgeCooldown > 0.f) return;
	DodgeCooldown = 0.7f;
	IFrames = 0.5f;
	PlayMontage(DodgeMontage);
	FVector Side = Don->GetWishDirection();
	if (Side.IsNearlyZero()) Side = FVector::CrossProduct(FVector::UpVector, Don->GetCameraForward().GetSafeNormal2D());
	Don->LaunchCharacter(Side.GetSafeNormal() * 1500.f + FVector(0, 0, 350.f), true, false);
	// A perfectly timed dodge (threat warning active) is rewarded with focus.
	if (Don->SenseAlpha > 0.4f) Don->AddFocus(10.f);
}

void UCombatComponent::TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);
	Cooldown -= DeltaTime;
	IFrames -= DeltaTime;
	DodgeCooldown -= DeltaTime;
	if (ComboTimer > 0.f) { ComboTimer -= DeltaTime; if (ComboTimer <= 0.f) Combo = 0; }

	if (bLunging)
	{
		UCharacterMovementComponent* Move = Don->GetCharacterMovement();
		AGlitchDrone* T = LungeTarget.Get();
		if (!T || !T->IsAlive()) { bLunging = false; Move->SetMovementMode(MOVE_Falling); return; }
		const FVector To = T->GetActorLocation() - Don->GetActorLocation();
		if (To.Size() < MeleeRange * 0.85f)
		{
			bLunging = false;
			Move->SetMovementMode(MOVE_Falling);
			Move->Velocity *= 0.15f;
			Strike(T);
		}
		else
		{
			Move->Velocity = To.GetSafeNormal() * LungeSpeed;
		}
	}
}
