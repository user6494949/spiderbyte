#include "MissionDirector.h"
#include "GlitchDrone.h"
#include "DonCharacter.h"

#include "EngineUtils.h"
#include "Kismet/GameplayStatics.h"
#include "TimerManager.h"

#define LOCTEXT_NAMESPACE "Spiderbyte"

AMissionDirector::AMissionDirector()
{
	PrimaryActorTick.bCanEverTick = true;
}

void AMissionDirector::BeginPlay()
{
	Super::BeginPlay();
	Don = Cast<ADonCharacter>(UGameplayStatics::GetPlayerCharacter(this, 0));
	SetStage(EMissionStage::Intro);
	Objective = LOCTEXT("ObjCall", "Incoming call: Ms. Okafor");

	FTimerHandle H;
	GetWorldTimerManager().SetTimer(H, [this]()
	{
		Say({
			{TEXT("Ms. Okafor"), TEXT("Don. You're on the roof again, aren't you? I can hear the wind on your mic.")},
			{TEXT("Don"),        TEXT("Define \"roof\". Technically I'm on a ledge. A ledge is like a balcony with ambition.")},
			{TEXT("Ms. Okafor"), TEXT("The suit's uplink is finally stable. Before you go and test it on the entire skyline, come to the lab.")},
			{TEXT("Don"),        TEXT("Kestrel Avenue. On my way. Taking the scenic route.")},
			{TEXT("Ms. Okafor"), TEXT("There is no other route with you.")},
		}, [this]() { SetStage(EMissionStage::ReachLab); });
	}, 1.5f, false);
}

void AMissionDirector::Say(std::initializer_list<FLineSpec> Lines, TFunction<void()> Then)
{
	Queue.Reset();
	for (const auto& L : Lines)
	{
		FDialogueLine D;
		D.Speaker = FText::FromString(L.Speaker);
		D.Line = FText::FromString(L.Text);
		D.Duration = FMath::Max(2.6f, FCString::Strlen(L.Text) * 0.055f);
		Queue.Add(D);
	}
	OnQueueDone = MoveTemp(Then);
	LineTimer = Queue.Num() ? Queue[0].Duration : 0.f;
	if (Queue.Num()) OnDialogueLine(Queue[0]);
}

bool AMissionDirector::GetCurrentLine(FDialogueLine& Out) const
{
	if (!Queue.Num()) return false;
	Out = Queue[0];
	return true;
}

bool AMissionDirector::FindTagged(FName Tag, FVector& Out) const
{
	for (TActorIterator<AActor> It(GetWorld()); It; ++It)
	{
		if (It->ActorHasTag(Tag)) { Out = It->GetActorLocation(); return true; }
	}
	return false;
}

FVector AMissionDirector::FindRooftopNear(const FVector& Around, float MinDist, float MaxDist) const
{
	FCollisionQueryParams Params(SCENE_QUERY_STAT(MissionRoof), false, Don);
	FVector Best = Around + FVector(MinDist, 0, 0);
	float BestZ = -FLT_MAX;
	for (int32 i = 0; i < 24; ++i)
	{
		const float Ang = FMath::FRandRange(0.f, 2.f * PI);
		const float R = FMath::FRandRange(MinDist, MaxDist);
		const FVector Top = Around + FVector(FMath::Cos(Ang) * R, FMath::Sin(Ang) * R, 60000.f);
		FHitResult Hit;
		if (GetWorld()->LineTraceSingleByChannel(Hit, Top, Top - FVector(0, 0, 120000.f), ECC_Visibility, Params) && Hit.ImpactNormal.Z > 0.8f)
		{
			// Prefer tall-ish (rooftop) results so missions happen up in the skyline.
			if (Hit.ImpactPoint.Z > BestZ) { BestZ = Hit.ImpactPoint.Z; Best = Hit.ImpactPoint; }
		}
	}
	return Best;
}

AGlitchDrone* AMissionDirector::SpawnDrone(const FVector& At, uint8 InRole, const TArray<FVector>& Path)
{
	FActorSpawnParameters P;
	P.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AdjustIfPossibleButAlwaysSpawn;
	AGlitchDrone* D = GetWorld()->SpawnActor<AGlitchDrone>(AGlitchDrone::StaticClass(), At, FRotator::ZeroRotator, P);
	if (D)
	{
		D->Configure(static_cast<EDroneRole>(InRole), Path);
		Tracked.Add(D);
	}
	return D;
}

int32 AMissionDirector::AliveCount() const
{
	int32 N = 0;
	for (const auto& D : Tracked) if (D.IsValid() && D->IsAlive()) ++N;
	return N;
}

void AMissionDirector::SetStage(EMissionStage NewStage)
{
	Stage = NewStage;
	bHasMarker = false;
	const FVector P = Don ? Don->GetActorLocation() : FVector::ZeroVector;

	switch (Stage)
	{
	case EMissionStage::ReachLab:
		if (!FindTagged(TEXT("SB_LabRoof"), MarkerLocation)) MarkerLocation = FindRooftopNear(P, 15000.f, 25000.f);
		bHasMarker = true;
		Objective = LOCTEXT("ObjLab", "Swing to Ms. Okafor's lab on Kestrel Avenue");
		break;
	case EMissionStage::FultonMarket:
		if (!FindTagged(TEXT("SB_FultonMarket"), MarkerLocation)) MarkerLocation = FindRooftopNear(P, 12000.f, 20000.f);
		MarkerLocation.Z += 1200.f;
		bHasMarker = true;
		bSpawnedWave = false;
		Tracked.Reset();
		Objective = LOCTEXT("ObjFulton", "Get to Fulton Market");
		break;
	case EMissionStage::CourierChase:
		StartCourier();
		break;
	case EMissionStage::Warden:
	{
		FVector Arena;
		if (!FindTagged(TEXT("SB_WardenArena"), Arena)) Arena = P + Don->GetCameraForward().GetSafeNormal2D() * 3000.f;
		Tracked.Reset();
		Boss = SpawnDrone(Arena + FVector(0, 0, 1800.f), (uint8)EDroneRole::Warden);
		bBossReinforced = false;
		Objective = LOCTEXT("ObjWarden", "Take down the Warden");
		break;
	}
	case EMissionStage::FreeRoam:
		bChapterComplete = true;
		Objective = LOCTEXT("ObjRoam", "Free roam: explore New Harbor");
		break;
	default: break;
	}
	OnStageChanged(Stage);
}

void AMissionDirector::StartCourier()
{
	TArray<FVector> Path;
	for (int32 i = 0; i < 8; ++i)
	{
		FVector Pt;
		if (!FindTagged(*FString::Printf(TEXT("SB_CourierPath_%d"), i), Pt)) break;
		Path.Add(Pt);
	}
	FVector Cursor = Don->GetActorLocation();
	while (Path.Num() < 8)
	{
		Cursor = FindRooftopNear(Cursor, 6000.f, 10000.f) + FVector(0, 0, 900.f);
		Path.Add(Cursor);
	}
	Tracked.Reset();
	Courier = SpawnDrone(Don->GetActorLocation() + Don->GetCameraForward().GetSafeNormal2D() * 2500.f + FVector(0, 0, 600.f), (uint8)EDroneRole::Courier, Path);
	TimeLimit = 100.f;
}

void AMissionDirector::OnPlayerDefeated()
{
	Say({ {TEXT("Ms. Okafor"), TEXT("Suit integrity critical. I've rebooted you somewhere safe. Breathe, Don.")} });
}

void AMissionDirector::Tick(float Dt)
{
	Super::Tick(Dt);
	if (!Don) return;

	// Dialogue queue.
	if (Queue.Num())
	{
		LineTimer -= Dt;
		if (LineTimer <= 0.f)
		{
			Queue.RemoveAt(0);
			if (Queue.Num()) { LineTimer = Queue[0].Duration; OnDialogueLine(Queue[0]); }
			else if (OnQueueDone) { TFunction<void()> Fn = MoveTemp(OnQueueDone); OnQueueDone = nullptr; Fn(); }
		}
	}

	const FVector P = Don->GetActorLocation();
	switch (Stage)
	{
	case EMissionStage::ReachLab:
		if (FVector::Dist(P, MarkerLocation) < 700.f)
		{
			bHasMarker = false;
			Stage = EMissionStage::Intro; // holding stage while talking
			Objective = FText::GetEmpty();
			Say({
				{TEXT("Ms. Okafor"), TEXT("Diagnostics are clean. Byte-lines holding at ninety-eight percent tensile strength.")},
				{TEXT("Don"),        TEXT("And the other two percent?")},
				{TEXT("Ms. Okafor"), TEXT("The other two percent is why I'd like you to stop jumping off things before checking the anchor.")},
				{TEXT("Police band"),TEXT("All units, multiple unidentified drones over Fulton Market. Shots fired. Civilians on the street.")},
				{TEXT("Don"),        TEXT("Drones. Shooting. On a Tuesday. I'm going.")},
				{TEXT("Ms. Okafor"), TEXT("Don, the suit isn't armoured. Keep moving and let them miss.")},
			}, [this]() { SetStage(EMissionStage::FultonMarket); });
		}
		break;

	case EMissionStage::FultonMarket:
		if (!bSpawnedWave && FVector::Dist(P, MarkerLocation) < 6000.f)
		{
			bSpawnedWave = true;
			for (int32 i = 0; i < 6; ++i)
			{
				SpawnDrone(MarkerLocation + FVector(FMath::FRandRange(-1400.f, 1400.f), FMath::FRandRange(-1400.f, 1400.f), FMath::FRandRange(-300.f, 600.f)), (uint8)EDroneRole::Grunt);
			}
			Say({ {TEXT("Don"), TEXT("Okay. Six of them. Very loud, very rude, very shiny.")} });
		}
		if (bSpawnedWave)
		{
			const int32 Left = AliveCount();
			Objective = FText::Format(LOCTEXT("ObjDrones", "Stop the Glitch drones · {0} left"), Left);
			bHasMarker = false;
			if (Left == 0)
			{
				Stage = EMissionStage::Intro;
				Objective = FText::GetEmpty();
				Say({
					{TEXT("Don"),        TEXT("Every drone has the same mark on the hull. A line, broken in the middle.")},
					{TEXT("Ms. Okafor"), TEXT("Wraithline. A crew that's been poking at the city grid for months. Quiet, careful. Until tonight.")},
					{TEXT("Don"),        TEXT("Wait, one more just took off north. It's not attacking. It's running.")},
					{TEXT("Ms. Okafor"), TEXT("Then it's carrying something they care about. Don't lose it.")},
				}, [this]() { SetStage(EMissionStage::CourierChase); });
			}
		}
		break;

	case EMissionStage::CourierChase:
		TimeLimit -= Dt;
		if (Courier.IsValid() && Courier->IsAlive())
		{
			bHasMarker = true;
			MarkerLocation = Courier->GetActorLocation();
			Objective = FText::Format(LOCTEXT("ObjCourier", "Catch the courier drone · {0}s"), FMath::CeilToInt(TimeLimit));
			if (TimeLimit <= 0.f)
			{
				Courier->Destroy();
				Say({ {TEXT("Ms. Okafor"), TEXT("Signal's gone dark. No, wait, it's looping back. Try again, and cut the corners this time.")} });
				StartCourier();
			}
		}
		else
		{
			bHasMarker = false;
			Stage = EMissionStage::Intro;
			Objective = FText::GetEmpty();
			Say({
				{TEXT("Don"),        TEXT("Got it. There's a drive bolted inside. Someone wrote on it in marker: HARBOR KEY.")},
				{TEXT("Ms. Okafor"), TEXT("That's a master credential for the city's power grid. Every substation. Every traffic light.")},
				{TEXT("Don"),        TEXT("Cool. Cool cool cool. Why is the sky humming?")},
				{TEXT("Ms. Okafor"), TEXT("Something heavy just left a rooftop two blocks from you. Don, move!")},
			}, [this]() { SetStage(EMissionStage::Warden); });
		}
		break;

	case EMissionStage::Warden:
		if (Boss.IsValid() && Boss->IsAlive())
		{
			bHasMarker = true;
			MarkerLocation = Boss->GetActorLocation();
			Objective = FText::Format(LOCTEXT("ObjWardenHP", "Take down the Warden · {0}%"), FMath::RoundToInt(Boss->Health / Boss->MaxHealth * 100.f));
			if (!bBossReinforced && Boss->Health <= Boss->MaxHealth * 0.5f)
			{
				bBossReinforced = true;
				for (int32 i = 0; i < 3; ++i) SpawnDrone(Boss->GetActorLocation() + FVector(FMath::FRandRange(-800.f, 800.f), FMath::FRandRange(-800.f, 800.f), 200.f), (uint8)EDroneRole::Grunt);
				Say({
					{TEXT("Warden"), TEXT("THREAT ESCALATION APPROVED. DEPLOYING SUPPORT UNITS.")},
					{TEXT("Don"),    TEXT("You can't just call your friends. That's my move.")},
				});
			}
		}
		else
		{
			const int32 Left = AliveCount();
			bHasMarker = false;
			Objective = FText::Format(LOCTEXT("ObjClear", "Clear the remaining drones · {0} left"), Left);
			if (Left == 0)
			{
				Stage = EMissionStage::Outro;
				Objective = FText::GetEmpty();
				Say({
					{TEXT("Unknown voice"), TEXT("That was genuinely impressive. Keep the drive, little spider. It was a copy.")},
					{TEXT("Don"),           TEXT("Who is this? How are you on this channel?")},
					{TEXT("Unknown voice"), TEXT("Wraithline is on every channel, Don. See you around New Harbor.")},
					{TEXT("Don"),           TEXT("...They know my name.")},
					{TEXT("Ms. Okafor"),    TEXT("Come to the lab. Right now. We're changing every encryption key you own.")},
				}, [this]() { SetStage(EMissionStage::FreeRoam); });
			}
		}
		break;

	default: break;
	}
}

#undef LOCTEXT_NAMESPACE
