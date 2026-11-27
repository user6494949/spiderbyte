#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "DroneBolt.generated.h"

class USphereComponent;
class UStaticMeshComponent;
class UProjectileMovementComponent;
class UPointLightComponent;

/** Energy bolt fired by drones. Triggers Don's threat warning when it gets close. */
UCLASS()
class SPIDERBYTE_API ADroneBolt : public AActor
{
	GENERATED_BODY()

public:
	ADroneBolt();
	virtual void Tick(float DeltaSeconds) override;

	UPROPERTY(VisibleAnywhere) TObjectPtr<USphereComponent> Collision;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> Mesh;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UPointLightComponent> Glow;
	UPROPERTY(VisibleAnywhere) TObjectPtr<UProjectileMovementComponent> Projectile;
	UPROPERTY(EditAnywhere, Category = "Bolt") float Damage = 8.f;

protected:
	virtual void BeginPlay() override;

private:
	UFUNCTION()
	void OnOverlap(UPrimitiveComponent* OverlappedComp, AActor* Other, UPrimitiveComponent* OtherComp, int32 OtherBodyIndex, bool bFromSweep, const FHitResult& Sweep);
};
