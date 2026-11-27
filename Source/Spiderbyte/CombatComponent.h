#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "CombatComponent.generated.h"

class ADonCharacter;
class AGlitchDrone;
class UAnimMontage;

/** Fast acrobatic combat: target-seeking lunges, 4-hit combos with a launcher finisher, stun shots, i-frame dodges. */
UCLASS(ClassGroup = (Spiderbyte), meta = (BlueprintSpawnableComponent))
class SPIDERBYTE_API UCombatComponent : public UActorComponent
{
	GENERATED_BODY()

public:
	UCombatComponent();
	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;

	void Attack();
	void WebShot();
	void Dodge();
	void ResetCombo() { Combo = 0; ComboTimer = 0.f; }
	bool IsInvulnerable() const { return IFrames > 0.f; }

	UPROPERTY(BlueprintReadOnly, Category = "Combat") int32 Combo = 0;
	UPROPERTY(BlueprintReadOnly, Category = "Combat") bool bLunging = false;

	UPROPERTY(EditAnywhere, Category = "Combat") float LockOnRange = 1600.f;
	UPROPERTY(EditAnywhere, Category = "Combat") float MeleeRange = 260.f;
	UPROPERTY(EditAnywhere, Category = "Combat") float LungeSpeed = 3800.f;
	UPROPERTY(EditAnywhere, Category = "Combat") float WebRange = 3500.f;

	/** Optional: strike animations from the Game Animation Sample or Mixamo-retargeted packs, played in order. */
	UPROPERTY(EditAnywhere, Category = "Combat|Animation") TArray<TObjectPtr<UAnimMontage>> StrikeMontages;
	UPROPERTY(EditAnywhere, Category = "Combat|Animation") TObjectPtr<UAnimMontage> DodgeMontage;
	UPROPERTY(EditAnywhere, Category = "Combat|Animation") TObjectPtr<UAnimMontage> WebShotMontage;

protected:
	virtual void BeginPlay() override;

private:
	AGlitchDrone* FindTarget(float Range, float MinFacing) const;
	void Strike(AGlitchDrone* Target);
	void PlayMontage(UAnimMontage* Montage);

	UPROPERTY() TObjectPtr<ADonCharacter> Don;
	TWeakObjectPtr<AGlitchDrone> LungeTarget;
	float ComboTimer = 0.f;
	float Cooldown = 0.f;
	float IFrames = 0.f;
	float DodgeCooldown = 0.f;
};
