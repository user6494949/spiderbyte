#include "GlitchDrone.h"
#include "DroneBolt.h"
#include "DonCharacter.h"

#include "Components/SphereComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Engine/DamageEvents.h"
#include "UObject/ConstructorHelpers.h"
#include "TimerManager.h"
#include "GameFramework/Character.h"

AGlitchDrone::AGlitchDrone()
{
	PrimaryActorTick.bCanEverTick = true;

	Collision = CreateDefaultSubobject<USphereComponent>(TEXT("Collision"));
	Collision->InitSphereRadius(70.f);
	Collision->SetCollisionProfileName(TEXT("Pawn"));
	RootComponent = Collision;

	static ConstructorHelpers::FObjectFinder<UStaticMesh> Sphere(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cyl(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));

	Body = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Body"));
	Body->SetupAttachment(RootComponent);
	Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Body->SetRelativeScale3D(FVector(1.1f, 1.1f, 0.75f));
	if (Sphere.Succeeded()) Body->SetStaticMesh(Sphere.Object);

	Rotor = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Rotor"));
	Rotor->SetupAttachment(RootComponent);
	Rotor->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Rotor->SetRelativeScale3D(FVector(1.8f, 1.8f, 0.06f));
	Rotor->SetRelativeLocation(FVector(0, 0, 30.f));
	if (Cyl.Succeeded()) Rotor->SetStaticMesh(Cyl.Object);

	Eye = CreateDefaultSubobject<UPointLightComponent>(TEXT("Eye"));
	Eye->SetupAttachment(RootComponent);
	Eye->SetRelativeLocation(FVector(70.f, 0, 0));
	Eye->SetLightColor(FLinearColor(1.f, 0.18f, 0.1f));
	Eye->SetIntensity(4000.f);
	Eye->SetAttenuationRadius(600.f);
	Eye->SetCastShadows(false);

	BoltClass = ADroneBolt::StaticClass();
	OrbitPhase = FMath::FRandRange(0.f, 2.f * PI);
}

void AGlitchDrone::Configure(EDroneRole InRole, const TArray<FVector>& InPath)
{
	DroneRole = InRole;
	Path = InPath;
	switch (DroneRole)
	{
	case EDroneRole::Courier: MaxHealth = 1.f;  SetActorScale3D(FVector(0.8f)); break;
	case EDroneRole::Warden:  MaxHealth = 24.f; SetActorScale3D(FVector(2.6f)); Eye->SetIntensity(20000.f); break;
	default:                  MaxHealth = 3.f;  break;
	}
	Health = MaxHealth;
}

void AGlitchDrone::Stun(float Seconds)
{
	StunTime = DroneRole == EDroneRole::Warden ? Seconds * 0.35f : Seconds;
}

void AGlitchDrone::Fire()
{
	ACharacter* Player = UGameplayStatics::GetPlayerCharacter(this, 0);
	if (!Player || !BoltClass) return;
	const FVector From = GetActorLocation() + GetActorForwardVector() * 90.f * GetActorScale3D().X;
	const FVector Aim = Player->GetActorLocation() + Player->GetVelocity() * 0.3f;
	FActorSpawnParameters P; P.Owner = this; P.Instigator = this;
	P.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	GetWorld()->SpawnActor<ADroneBolt>(BoltClass, From, (Aim - From).Rotation(), P);
}

void AGlitchDrone::Tick(float Dt)
{
	Super::Tick(Dt);
	if (!IsAlive()) return;
	Rotor->AddLocalRotation(FRotator(0.f, 1400.f * Dt, 0.f));

	FVector Loc = GetActorLocation();
	if (StunTime > 0.f)
	{
		StunTime -= Dt;
		KnockVelocity.Z -= 600.f * Dt;
		KnockVelocity *= FMath::Max(0.f, 1.f - 2.f * Dt);
		SetActorLocation(Loc + KnockVelocity * Dt, true);
		return;
	}

	if (DroneRole == EDroneRole::Courier && Path.Num())
	{
		const FVector Target = Path[PathIndex];
		const FVector To = Target - Loc;
		if (To.Size() < 300.f) PathIndex = (PathIndex + 1) % Path.Num();
		SetActorLocation(Loc + To.GetSafeNormal() * 2100.f * Dt + KnockVelocity * Dt, true);
		SetActorRotation(FMath::RInterpTo(GetActorRotation(), To.Rotation(), Dt, 4.f));
		KnockVelocity *= FMath::Max(0.f, 1.f - 3.f * Dt);
		return;
	}

	ACharacter* Player = UGameplayStatics::GetPlayerCharacter(this, 0);
	if (!Player) return;
	const FVector P = Player->GetActorLocation();
	const float Dist = FVector::Dist(P, Loc);

	// Circle-strafe the player at a role-dependent radius and height.
	OrbitPhase += Dt * 0.5f;
	const float Radius = DroneRole == EDroneRole::Warden ? 1600.f : 900.f;
	const float Height = DroneRole == EDroneRole::Warden ? 900.f : 450.f;
	const FVector Home = P + FVector(FMath::Cos(OrbitPhase) * Radius, FMath::Sin(OrbitPhase) * Radius, Height);
	FVector Desired = Dist < 8000.f ? (Home - Loc) * 1.6f : FVector::ZeroVector;
	Desired = Desired.GetClampedToMaxSize(DroneRole == EDroneRole::Warden ? 1400.f : 1800.f);

	SetActorLocation(Loc + (Desired + KnockVelocity) * Dt, true);
	KnockVelocity *= FMath::Max(0.f, 1.f - 2.5f * Dt);
	SetActorRotation(FMath::RInterpTo(GetActorRotation(), (P - Loc).Rotation(), Dt, 6.f));

	FireTimer -= Dt;
	if (Dist < 5500.f && FireTimer <= 0.f)
	{
		FireTimer = DroneRole == EDroneRole::Warden ? FMath::FRandRange(0.6f, 1.2f) : FMath::FRandRange(2.f, 3.5f);
		Fire();
		if (DroneRole == EDroneRole::Warden)
		{
			FTimerHandle H;
			GetWorldTimerManager().SetTimer(H, this, &AGlitchDrone::Fire, 0.15f, false);
		}
	}
}

float AGlitchDrone::TakeDamage(float Damage, FDamageEvent const& DamageEvent, AController* EventInstigator, AActor* DamageCauser)
{
	if (!IsAlive()) return 0.f;
	Super::TakeDamage(Damage, DamageEvent, EventInstigator, DamageCauser);
	Health -= Damage;
	OnHitFX();
	if (Health <= 0.f) Die();
	return Damage;
}

void AGlitchDrone::Die()
{
	Health = 0.f;
	OnDestroyedFX();
	SetActorEnableCollision(false);
	SetActorHiddenInGame(true);
	SetLifeSpan(2.f); // leave time for BP VFX
}
