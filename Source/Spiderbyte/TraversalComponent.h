#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "TraversalComponent.generated.h"

class ADonCharacter;
class UCableComponent;
class UCharacterMovementComponent;
class UMaterialInterface;

UENUM(BlueprintType)
enum class ETraversalState : uint8
{
	None,
	Swinging,
	WallRunning,
	Zipping
};

/**
 * Physics-driven traversal: pendulum byte-line swinging anchored to real
 * building geometry, vertical wall-running, wall-jumps and point-zips.
 * All distances are in centimetres (Unreal units).
 */
UCLASS(ClassGroup = (Spiderbyte), meta = (BlueprintSpawnableComponent))
class SPIDERBYTE_API UTraversalComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UTraversalComponent();
	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;

	void StartSwing();
	void EndSwing(bool bWithBoost);
	void TryZip();
	bool TryWallJump();
	void OnLanded();
	void CancelAll();

	bool IsSwinging() const { return State == ETraversalState::Swinging; }
	bool IsBusy() const { return State == ETraversalState::Zipping || State == ETraversalState::WallRunning; }

	UPROPERTY(BlueprintReadOnly, Category = "Traversal") ETraversalState State = ETraversalState::None;
	UPROPERTY(BlueprintReadOnly, Category = "Traversal") FVector Anchor = FVector::ZeroVector;
	UPROPERTY(BlueprintReadOnly, Category = "Traversal") FVector WallNormal = FVector::ZeroVector;
	/** -1..1 left/right swing lean for the animation blueprint. */
	UPROPERTY(BlueprintReadOnly, Category = "Traversal") float SwingLean = 0.f;

	// ---- Tunables (designers: tweak in BP_Don's Traversal component) ----
	UPROPERTY(EditAnywhere, Category = "Traversal|Swing") float SearchForward = 2200.f;
	UPROPERTY(EditAnywhere, Category = "Traversal|Swing") float SearchUp = 2400.f;
	UPROPERTY(EditAnywhere, Category = "Traversal|Swing") float MinAnchorHeight = 500.f;
	UPROPERTY(EditAnywhere, Category = "Traversal|Swing") float MinRopeLength = 900.f;
	UPROPERTY(EditAnywhere, Category = "Traversal|Swing") float MaxRopeLength = 6500.f;
	UPROPERTY(EditAnywhere, Category = "Traversal|Swing") float PumpAcceleration = 1500.f;
	UPROPERTY(EditAnywhere, Category = "Traversal|Swing") float ReelInSpeed = 160.f;
	UPROPERTY(EditAnywhere, Category = "Traversal|Swing") float ReleaseBoost = 500.f;
	UPROPERTY(EditAnywhere, Category = "Traversal|Swing") float ReleaseLift = 650.f;
	UPROPERTY(EditAnywhere, Category = "Traversal|Swing") float MaxSwingSpeed = 6200.f;
	UPROPERTY(EditAnywhere, Category = "Traversal|Wall")  float WallRunSpeed = 1300.f;
	UPROPERTY(EditAnywhere, Category = "Traversal|Wall")  float WallDetectDistance = 70.f;
	UPROPERTY(EditAnywhere, Category = "Traversal|Zip")   float ZipRange = 7000.f;
	UPROPERTY(EditAnywhere, Category = "Traversal|Zip")   float ZipSpeed = 5200.f;
	/** Socket on the MetaHuman body the byte-line leaves from. */
	UPROPERTY(EditAnywhere, Category = "Traversal|Visual") FName HandSocket = TEXT("hand_r");
	/** Glowing cyan material for the line (see docs/REALISM.md). */
	UPROPERTY(EditAnywhere, Category = "Traversal|Visual") TObjectPtr<UMaterialInterface> LineMaterial;

protected:
	virtual void BeginPlay() override;

private:
	bool FindAnchor(FVector& OutAnchor) const;
	bool TraceWall(const FVector& Direction, FHitResult& OutHit) const;
	void TickSwing(float Dt);
	void TickWallRun(float Dt);
	void TickZip(float Dt);
	void TryStartWallRun();
	void UpdateLine();

	UPROPERTY() TObjectPtr<ADonCharacter> Don;
	UPROPERTY() TObjectPtr<UCharacterMovementComponent> Move;
	UPROPERTY() TObjectPtr<UCableComponent> Line;

	float RopeLength = 0.f;
	FVector ZipTarget = FVector::ZeroVector;
	bool bZipToLedge = false;
	float WallRunCooldown = 0.f;
};
