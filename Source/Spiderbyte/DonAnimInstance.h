#pragma once

#include "CoreMinimal.h"
#include "Animation/AnimInstance.h"
#include "TraversalComponent.h"
#include "DonAnimInstance.generated.h"

/**
 * Parent class for ABP_Don. Exposes everything the animation graph needs.
 * Recommended: ground locomotion from Epic's Game Animation Sample (motion
 * matching), with swing / wall-run / zip poses blended on top by State.
 */
UCLASS()
class SPIDERBYTE_API UDonAnimInstance : public UAnimInstance
{
	GENERATED_BODY()

public:
	virtual void NativeUpdateAnimation(float DeltaSeconds) override;

	UPROPERTY(BlueprintReadOnly, Category = "Don") float GroundSpeed = 0.f;
	UPROPERTY(BlueprintReadOnly, Category = "Don") float VerticalSpeed = 0.f;
	UPROPERTY(BlueprintReadOnly, Category = "Don") bool bIsFalling = false;
	UPROPERTY(BlueprintReadOnly, Category = "Don") ETraversalState Traversal = ETraversalState::None;
	UPROPERTY(BlueprintReadOnly, Category = "Don") float SwingLean = 0.f;
	/** Direction to the anchor in component space, for an IK reach toward the line. */
	UPROPERTY(BlueprintReadOnly, Category = "Don") FVector AnchorDirection = FVector::ZeroVector;
	UPROPERTY(BlueprintReadOnly, Category = "Don") bool bLunging = false;
	UPROPERTY(BlueprintReadOnly, Category = "Don") bool bMasked = true;
};
