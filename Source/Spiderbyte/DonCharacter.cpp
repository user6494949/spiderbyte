#include "DonCharacter.h"
#include "TraversalComponent.h"
#include "CombatComponent.h"
#include "SpiderbytePerformance.h"
#include "SpiderbyteGameMode.h"
#include "MissionDirector.h"

#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/SpringArmComponent.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "InputAction.h"
#include "InputMappingContext.h"
#include "InputModifiers.h"
#include "Engine/LocalPlayer.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/DamageEvents.h"

ADonCharacter::ADonCharacter()
{
	PrimaryActorTick.bCanEverTick = true;

	// Don is ~1.65 m tall (teen proportions); MetaHuman "tall/average" body fits this capsule.
	GetCapsuleComponent()->InitCapsuleSize(32.f, 83.f);

	bUseControllerRotationPitch = bUseControllerRotationYaw = bUseControllerRotationRoll = false;

	UCharacterMovementComponent* MoveComp = GetCharacterMovement();
	MoveComp->bOrientRotationToMovement = true;
	MoveComp->RotationRate = FRotator(0.f, 640.f, 0.f);
	MoveComp->MaxWalkSpeed = 950.f;            // superhuman sprint
	MoveComp->MaxAcceleration = 2600.f;
	MoveComp->BrakingDecelerationWalking = 2200.f;
	MoveComp->GroundFriction = 7.f;
	MoveComp->JumpZVelocity = 980.f;
	MoveComp->AirControl = 0.45f;
	MoveComp->GravityScale = 1.65f;
	MoveComp->FallingLateralFriction = 0.f;
	MoveComp->BrakingDecelerationFalling = 0.f;
	MoveComp->MaxFlySpeed = 6000.f;
	MoveComp->BrakingDecelerationFlying = 0.f;
	MoveComp->bCanWalkOffLedges = true;
	MoveComp->MaxStepHeight = 55.f;
	JumpMaxCount = 2;

	CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
	CameraBoom->SetupAttachment(RootComponent);
	CameraBoom->TargetArmLength = BaseArmLength;
	CameraBoom->SocketOffset = FVector(0.f, 45.f, 60.f);
	CameraBoom->bUsePawnControlRotation = true;
	CameraBoom->bEnableCameraLag = true;
	CameraBoom->CameraLagSpeed = 14.f;
	CameraBoom->CameraLagMaxDistance = 220.f;
	CameraBoom->ProbeSize = 14.f;

	FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
	FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
	FollowCamera->bUsePawnControlRotation = false;
	FollowCamera->SetFieldOfView(BaseFOV);

	// Filmic camera: subtle lens imperfections are a big part of perceived realism.
	FPostProcessSettings& PP = FollowCamera->PostProcessSettings;
	PP.bOverride_MotionBlurAmount = true;      PP.MotionBlurAmount = 0.45f;
	PP.bOverride_MotionBlurMax = true;         PP.MotionBlurMax = 4.f;
	PP.bOverride_VignetteIntensity = true;     PP.VignetteIntensity = 0.3f;
	PP.bOverride_SceneFringeIntensity = true;  PP.SceneFringeIntensity = 0.35f;
	PP.bOverride_FilmGrainIntensity = true;    PP.FilmGrainIntensity = 0.06f;
	PP.bOverride_BloomIntensity = true;        PP.BloomIntensity = 0.6f;

	GetMesh()->SetRelativeLocationAndRotation(FVector(0.f, 0.f, -83.f), FRotator(0.f, -90.f, 0.f));

	Traversal = CreateDefaultSubobject<UTraversalComponent>(TEXT("Traversal"));
	Combat = CreateDefaultSubobject<UCombatComponent>(TEXT("Combat"));
}

void ADonCharacter::BeginPlay()
{
	Super::BeginPlay();
	Health = MaxHealth;
	LastSafeLocation = GetActorLocation();
	OnMaskChanged(bMasked);
}

void ADonCharacter::BuildInput()
{
	auto MakeAction = [this](const TCHAR* Name, EInputActionValueType Type)
	{
		UInputAction* A = NewObject<UInputAction>(this, Name);
		A->ValueType = Type;
		return A;
	};
	Mapping = NewObject<UInputMappingContext>(this, TEXT("IMC_Don"));
	IA_Move   = MakeAction(TEXT("IA_Move"),   EInputActionValueType::Axis2D);
	IA_Look   = MakeAction(TEXT("IA_Look"),   EInputActionValueType::Axis2D);
	IA_Jump   = MakeAction(TEXT("IA_Jump"),   EInputActionValueType::Boolean);
	IA_Swing  = MakeAction(TEXT("IA_Swing"),  EInputActionValueType::Boolean);
	IA_Zip    = MakeAction(TEXT("IA_Zip"),    EInputActionValueType::Boolean);
	IA_Attack = MakeAction(TEXT("IA_Attack"), EInputActionValueType::Boolean);
	IA_Web    = MakeAction(TEXT("IA_Web"),    EInputActionValueType::Boolean);
	IA_Dodge  = MakeAction(TEXT("IA_Dodge"),  EInputActionValueType::Boolean);
	IA_Mask   = MakeAction(TEXT("IA_Mask"),   EInputActionValueType::Boolean);
	IA_Heal   = MakeAction(TEXT("IA_Heal"),   EInputActionValueType::Boolean);
	IA_Perf   = MakeAction(TEXT("IA_Perf"),   EInputActionValueType::Boolean);

	auto MapMove = [this](FKey Key, bool bSwizzle, bool bNegate)
	{
		FEnhancedActionKeyMapping& M = Mapping->MapKey(IA_Move, Key);
		if (bSwizzle)
		{
			UInputModifierSwizzleAxis* S = NewObject<UInputModifierSwizzleAxis>(Mapping);
			S->Order = EInputAxisSwizzle::YXZ;
			M.Modifiers.Add(S);
		}
		if (bNegate) { M.Modifiers.Add(NewObject<UInputModifierNegate>(Mapping)); }
	};
	MapMove(EKeys::W, true, false);
	MapMove(EKeys::S, true, true);
	MapMove(EKeys::A, false, true);
	MapMove(EKeys::D, false, false);
	Mapping->MapKey(IA_Move, EKeys::Gamepad_Left2D);

	auto MapLook = [this](FKey Key)
	{
		FEnhancedActionKeyMapping& M = Mapping->MapKey(IA_Look, Key);
		UInputModifierNegate* N = NewObject<UInputModifierNegate>(Mapping);
		N->bX = false; N->bY = true; N->bZ = false;
		M.Modifiers.Add(N);
	};
	MapLook(EKeys::Mouse2D);
	MapLook(EKeys::Gamepad_Right2D);

	auto Map = [this](UInputAction* A, std::initializer_list<FKey> Keys) { for (const FKey& K : Keys) Mapping->MapKey(A, K); };
	Map(IA_Jump,   { EKeys::SpaceBar, EKeys::Gamepad_FaceButton_Bottom });
	Map(IA_Swing,  { EKeys::LeftShift, EKeys::RightMouseButton, EKeys::Gamepad_RightTriggerAxis });
	Map(IA_Zip,    { EKeys::E, EKeys::Gamepad_LeftTriggerAxis });
	Map(IA_Attack, { EKeys::LeftMouseButton, EKeys::F, EKeys::Gamepad_FaceButton_Left });
	Map(IA_Web,    { EKeys::Q, EKeys::Gamepad_RightShoulder });
	Map(IA_Dodge,  { EKeys::C, EKeys::LeftAlt, EKeys::Gamepad_FaceButton_Right });
	Map(IA_Mask,   { EKeys::M, EKeys::Gamepad_Special_Left });
	Map(IA_Heal,   { EKeys::R, EKeys::Gamepad_DPad_Up });
	Map(IA_Perf,   { EKeys::F10 });
}

void ADonCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
	BuildInput();

	if (APlayerController* PC = Cast<APlayerController>(GetController()))
	{
		if (UEnhancedInputLocalPlayerSubsystem* Sub = ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer()))
		{
			Sub->ClearAllMappings();
			Sub->AddMappingContext(Mapping, 0);
		}
	}

	UEnhancedInputComponent* EIC = CastChecked<UEnhancedInputComponent>(PlayerInputComponent);
	EIC->BindAction(IA_Move,   ETriggerEvent::Triggered, this, &ADonCharacter::Move);
	EIC->BindAction(IA_Move,   ETriggerEvent::Completed, this, &ADonCharacter::MoveReleased);
	EIC->BindAction(IA_Look,   ETriggerEvent::Triggered, this, &ADonCharacter::Look);
	EIC->BindAction(IA_Jump,   ETriggerEvent::Started,   this, &ADonCharacter::JumpPressed);
	EIC->BindAction(IA_Jump,   ETriggerEvent::Completed, this, &ADonCharacter::JumpReleased);
	EIC->BindAction(IA_Swing,  ETriggerEvent::Started,   this, &ADonCharacter::SwingPressed);
	EIC->BindAction(IA_Swing,  ETriggerEvent::Completed, this, &ADonCharacter::SwingReleased);
	EIC->BindAction(IA_Zip,    ETriggerEvent::Started,   this, &ADonCharacter::ZipPressed);
	EIC->BindAction(IA_Attack, ETriggerEvent::Started,   this, &ADonCharacter::AttackPressed);
	EIC->BindAction(IA_Web,    ETriggerEvent::Started,   this, &ADonCharacter::WebPressed);
	EIC->BindAction(IA_Dodge,  ETriggerEvent::Started,   this, &ADonCharacter::DodgePressed);
	EIC->BindAction(IA_Mask,   ETriggerEvent::Started,   this, &ADonCharacter::MaskPressed);
	EIC->BindAction(IA_Heal,   ETriggerEvent::Started,   this, &ADonCharacter::HealPressed);
	EIC->BindAction(IA_Perf,   ETriggerEvent::Started,   this, &ADonCharacter::PerfPressed);
}

FVector ADonCharacter::GetCameraForward() const
{
	return Controller ? Controller->GetControlRotation().Vector() : GetActorForwardVector();
}

FVector ADonCharacter::FollowCameraLocation() const
{
	return FollowCamera->GetComponentLocation();
}

FVector ADonCharacter::GetWishDirection() const
{
	if (!Controller) return FVector::ZeroVector;
	const FRotator Yaw(0.f, Controller->GetControlRotation().Yaw, 0.f);
	const FVector Fwd = FRotationMatrix(Yaw).GetUnitAxis(EAxis::X);
	const FVector Right = FRotationMatrix(Yaw).GetUnitAxis(EAxis::Y);
	return (Fwd * MoveInput.Y + Right * MoveInput.X).GetClampedToMaxSize(1.f);
}

void ADonCharacter::Move(const FInputActionValue& Value)
{
	MoveInput = Value.Get<FVector2D>();
	if (!Controller || Traversal->IsBusy()) return;
	const FVector Wish = GetWishDirection();
	AddMovementInput(Wish, Wish.Size());
}

void ADonCharacter::MoveReleased(const FInputActionValue&) { MoveInput = FVector2D::ZeroVector; }

void ADonCharacter::Look(const FInputActionValue& Value)
{
	const FVector2D L = Value.Get<FVector2D>();
	AddControllerYawInput(L.X);
	AddControllerPitchInput(L.Y);
}

void ADonCharacter::JumpPressed()
{
	if (Traversal->TryWallJump()) return;
	if (Traversal->IsSwinging()) { Traversal->EndSwing(true); return; }
	Jump();
}
void ADonCharacter::JumpReleased() { StopJumping(); }

void ADonCharacter::SwingPressed()
{
	bSwingHeld = true;
	if (GetCharacterMovement()->IsMovingOnGround())
	{
		LaunchCharacter(FVector(0.f, 0.f, 950.f), false, true);
	}
	Traversal->StartSwing();
}
void ADonCharacter::SwingReleased() { bSwingHeld = false; Traversal->EndSwing(true); }
void ADonCharacter::ZipPressed()    { Traversal->TryZip(); }
void ADonCharacter::AttackPressed() { Combat->Attack(); }
void ADonCharacter::WebPressed()    { Combat->WebShot(); }
void ADonCharacter::DodgePressed()  { Combat->Dodge(); }
void ADonCharacter::MaskPressed()   { bMasked = !bMasked; OnMaskChanged(bMasked); }
void ADonCharacter::HealPressed()
{
	if (Focus >= 100.f) { Health = FMath::Min(MaxHealth, Health + 50.f); Focus = 0.f; }
}
void ADonCharacter::PerfPressed() { USpiderbytePerformance::CycleMode(this); }

void ADonCharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	SenseAlpha = FMath::Max(0.f, SenseAlpha - DeltaSeconds * 2.5f);
	Health = FMath::Min(MaxHealth, Health + DeltaSeconds * 1.5f);

	// Speed-reactive camera: pull back and widen FOV as Don picks up speed.
	const float Speed = GetVelocity().Size();
	const float T = FMath::Clamp(Speed / 4500.f, 0.f, 1.f);
	CameraBoom->TargetArmLength = FMath::FInterpTo(CameraBoom->TargetArmLength, BaseArmLength + 260.f * T, DeltaSeconds, 3.f);
	FollowCamera->SetFieldOfView(FMath::FInterpTo(FollowCamera->FieldOfView, BaseFOV + 18.f * T, DeltaSeconds, 3.f));
}

void ADonCharacter::Landed(const FHitResult& Hit)
{
	Super::Landed(Hit);
	LastSafeLocation = GetActorLocation();
	Traversal->OnLanded();
}

float ADonCharacter::TakeDamage(float Damage, FDamageEvent const& DamageEvent, AController* EventInstigator, AActor* DamageCauser)
{
	if (Combat->IsInvulnerable()) return 0.f;
	const float Applied = Super::TakeDamage(Damage, DamageEvent, EventInstigator, DamageCauser);
	Health -= Damage;
	Combat->ResetCombo();
	OnDamaged(Damage);
	if (Health <= 0.f)
	{
		Health = MaxHealth;
		Traversal->CancelAll();
		SetActorLocation(LastSafeLocation + FVector(0, 0, 200), false, nullptr, ETeleportType::TeleportPhysics);
		GetCharacterMovement()->Velocity = FVector::ZeroVector;
		if (ASpiderbyteGameMode* GM = GetWorld()->GetAuthGameMode<ASpiderbyteGameMode>())
		{
			if (GM->Director) GM->Director->OnPlayerDefeated();
		}
	}
	return Applied;
}
