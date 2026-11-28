#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "GlitchDrone.generated.h"

class USphereComponent;
class UStaticMeshComponent;
class UPointLightComponent;
class ADroneBolt;

UENUM(BlueprintType)
enum class EDroneRole : uint8
{
	Grunt,    // Wraithline "Glitch" attack drone
	Courier,  // fast, evasive, carries the Harbor Key
	Warden    // heavy enforcer boss
};

/** Wraithline's drones. Swap the placeholder meshes for a detailed drone model in BP_GlitchDrone. */
UCLASS()
class SPIDERBYTE_API AGlitchDrone : public APawn
{
	GENERATED_BODY()

public:
	AGlitchDrone();
	virtual void Tick(float DeltaSeconds) override;
	virtual float TakeDamage(float Damage, struct FDamageEvent const& DamageEvent, AController* EventInstigator, AActor* DamageCauser) override;

	void Configure(EDroneRole InRole, const TArray<FVector>& InPath = TArray<FVector>());
	void Stun(float Seconds);
	void Knockback(const FVector& Impulse) { KnockVelocity += Impulse; }
	bool IsAlive() const { return Health > 0.f; }

	UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<USphereComponent> Collision;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<UStaticMeshComponent> Body;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<UStaticMeshComponent> Rotor;
	UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<UPointLightComponent> Eye;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Drone") EDroneRole DroneRole = EDroneRole::Grunt;
	UPROPERTY(BlueprintReadOnly, Category = "Drone") float Health = 3.f;
	UPROPERTY(BlueprintReadOnly, Category = "Drone") float MaxHealth = 3.f;
	UPROPERTY(EditAnywhere, Category = "Drone") TSubclassOf<ADroneBolt> BoltClass;

	/** BP hook for explosion VFX/SFX (Niagara) on destruction. */
	UFUNCTION(BlueprintImplementableEvent, Category = "Drone") void OnDestroyedFX();
	UFUNCTION(BlueprintImplementableEvent, Category = "Drone") void OnHitFX();

private:
	void Fire();
	void Die();

	TArray<FVector> Path;
	int32 PathIndex = 0;
	FVector KnockVelocity = FVector::ZeroVector;
	float StunTime = 0.f;
	float FireTimer = 2.f;
	float OrbitPhase = 0.f;
};
