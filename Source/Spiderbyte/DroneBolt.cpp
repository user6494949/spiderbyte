#include "DroneBolt.h"
#include "DonCharacter.h"
#include "GlitchDrone.h"

#include "Components/SphereComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "GameFramework/ProjectileMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "UObject/ConstructorHelpers.h"

ADroneBolt::ADroneBolt()
{
	PrimaryActorTick.bCanEverTick = true;
	InitialLifeSpan = 4.f;

	Collision = CreateDefaultSubobject<USphereComponent>(TEXT("Collision"));
	Collision->InitSphereRadius(22.f);
	Collision->SetCollisionProfileName(TEXT("OverlapAllDynamic"));
	RootComponent = Collision;

	static ConstructorHelpers::FObjectFinder<UStaticMesh> Sphere(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
	Mesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Mesh"));
	Mesh->SetupAttachment(RootComponent);
	Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Mesh->SetRelativeScale3D(FVector(0.5f, 0.25f, 0.25f));
	if (Sphere.Succeeded()) Mesh->SetStaticMesh(Sphere.Object);

	Glow = CreateDefaultSubobject<UPointLightComponent>(TEXT("Glow"));
	Glow->SetupAttachment(RootComponent);
	Glow->SetLightColor(FLinearColor(1.f, 0.2f, 0.1f));
	Glow->SetIntensity(3000.f);
	Glow->SetAttenuationRadius(400.f);
	Glow->SetCastShadows(false);

	Projectile = CreateDefaultSubobject<UProjectileMovementComponent>(TEXT("Projectile"));
	Projectile->InitialSpeed = 2600.f;
	Projectile->MaxSpeed = 2600.f;
	Projectile->ProjectileGravityScale = 0.f;
}

void ADroneBolt::BeginPlay()
{
	Super::BeginPlay();
	Collision->OnComponentBeginOverlap.AddDynamic(this, &ADroneBolt::OnOverlap);
	if (AGlitchDrone* Shooter = Cast<AGlitchDrone>(GetOwner()))
	{
		if (Shooter->DroneRole == EDroneRole::Warden) { Damage = 12.f; Projectile->Velocity *= 1.25f; }
	}
}

void ADroneBolt::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (ADonCharacter* Don = Cast<ADonCharacter>(UGameplayStatics::GetPlayerCharacter(this, 0)))
	{
		if (FVector::DistSquared(Don->GetActorLocation(), GetActorLocation()) < FMath::Square(700.f)) Don->WarnThreat();
	}
}

void ADroneBolt::OnOverlap(UPrimitiveComponent*, AActor* Other, UPrimitiveComponent*, int32, bool, const FHitResult&)
{
	if (Other == GetOwner() || Cast<AGlitchDrone>(Other) || Cast<ADroneBolt>(Other)) return;
	if (ADonCharacter* Don = Cast<ADonCharacter>(Other))
	{
		UGameplayStatics::ApplyDamage(Don, Damage, nullptr, this, UDamageType::StaticClass());
	}
	Destroy();
}
