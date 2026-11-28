#include "DonAnimInstance.h"
#include "DonCharacter.h"
#include "CombatComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Components/SkeletalMeshComponent.h"

void UDonAnimInstance::NativeUpdateAnimation(float DeltaSeconds)
{
	Super::NativeUpdateAnimation(DeltaSeconds);
	ADonCharacter* Don = Cast<ADonCharacter>(TryGetPawnOwner());
	if (!Don) return;

	const FVector V = Don->GetVelocity();
	GroundSpeed = V.Size2D();
	VerticalSpeed = V.Z;
	bIsFalling = Don->GetCharacterMovement()->IsFalling();
	Traversal = Don->Traversal->State;
	SwingLean = Don->Traversal->SwingLean;
	bLunging = Don->Combat->bLunging;
	bMasked = Don->bMasked;
	AnchorDirection = Traversal == ETraversalState::None ? FVector::ZeroVector
		: Don->GetMesh()->GetComponentTransform().InverseTransformVectorNoScale((Don->Traversal->Anchor - Don->GetActorLocation()).GetSafeNormal());
}
