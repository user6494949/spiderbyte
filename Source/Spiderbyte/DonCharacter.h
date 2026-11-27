#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "InputActionValue.h"
#include "DonCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class UTraversalComponent;
class UCombatComponent;
class UInputAction;
class UInputMappingContext;

/**
 * Don — the player character. Visuals come from a MetaHuman set up in the
 * BP_Don child Blueprint (see docs/DON_METAHUMAN.md). All gameplay lives here
 * and in the Traversal / Combat components.
 */
UCLASS()
class SPIDERBYTE_API ADonCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	ADonCharacter();

	virtual void Tick(float DeltaSeconds) override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	virtual float TakeDamage(float Damage, struct FDamageEvent const& DamageEvent, AController* EventInstigator, AActor* DamageCauser) override;
	virtual void Landed(const FHitResult& Hit) override;

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Don") TObjectPtr<USpringArmComponent> CameraBoom;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Don") TObjectPtr<UCameraComponent> FollowCamera;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Don") TObjectPtr<UTraversalComponent> Traversal;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "Don") TObjectPtr<UCombatComponent> Combat;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Don|Stats") float MaxHealth = 100.f;
	UPROPERTY(BlueprintReadOnly, Category = "Don|Stats") float Health = 100.f;
	UPROPERTY(BlueprintReadOnly, Category = "Don|Stats") float Focus = 0.f;
	/** 0..1 threat warning ("byte-sense"), drives HUD + optional head-tingle VFX. */
	UPROPERTY(BlueprintReadOnly, Category = "Don|Stats") float SenseAlpha = 0.f;
	UPROPERTY(BlueprintReadOnly, Category = "Don|Look") bool bMasked = true;

	/** Implement in BP_Don: show/hide the MetaHuman face + hair vs the mask mesh. */
	UFUNCTION(BlueprintImplementableEvent, Category = "Don|Look") void OnMaskChanged(bool bNowMasked);
	/** Implement in BP_Don for hit reactions (camera shake, montage, haptics). */
	UFUNCTION(BlueprintImplementableEvent, Category = "Don|Stats") void OnDamaged(float Amount);

	void AddFocus(float Amount) { Focus = FMath::Clamp(Focus + Amount, 0.f, 100.f); }
	void WarnThreat() { SenseAlpha = 1.f; }
	FVector2D GetMoveInput() const { return MoveInput; }
	/** Camera-relative desired move direction on the ground plane (length 0..1). */
	FVector GetWishDirection() const;
	FVector GetCameraForward() const;
	FVector FollowCameraLocation() const;
	bool IsSwingHeld() const { return bSwingHeld; }

protected:
	virtual void BeginPlay() override;

private:
	void BuildInput();
	void Move(const FInputActionValue& Value);
	void MoveReleased(const FInputActionValue& Value);
	void Look(const FInputActionValue& Value);
	void JumpPressed();
	void JumpReleased();
	void SwingPressed();
	void SwingReleased();
	void ZipPressed();
	void AttackPressed();
	void WebPressed();
	void DodgePressed();
	void MaskPressed();
	void HealPressed();
	void PerfPressed();

	UPROPERTY() TObjectPtr<UInputMappingContext> Mapping;
	UPROPERTY() TObjectPtr<UInputAction> IA_Move;
	UPROPERTY() TObjectPtr<UInputAction> IA_Look;
	UPROPERTY() TObjectPtr<UInputAction> IA_Jump;
	UPROPERTY() TObjectPtr<UInputAction> IA_Swing;
	UPROPERTY() TObjectPtr<UInputAction> IA_Zip;
	UPROPERTY() TObjectPtr<UInputAction> IA_Attack;
	UPROPERTY() TObjectPtr<UInputAction> IA_Web;
	UPROPERTY() TObjectPtr<UInputAction> IA_Dodge;
	UPROPERTY() TObjectPtr<UInputAction> IA_Mask;
	UPROPERTY() TObjectPtr<UInputAction> IA_Heal;
	UPROPERTY() TObjectPtr<UInputAction> IA_Perf;

	FVector2D MoveInput = FVector2D::ZeroVector;
	FVector LastSafeLocation = FVector::ZeroVector;
	bool bSwingHeld = false;
	float BaseArmLength = 360.f;
	float BaseFOV = 78.f;
};
