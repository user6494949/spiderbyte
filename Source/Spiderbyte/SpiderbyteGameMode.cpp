#include "SpiderbyteGameMode.h"
#include "DonCharacter.h"
#include "SpiderbyteHUD.h"
#include "MissionDirector.h"
#include "SpiderbytePerformance.h"
#include "UObject/ConstructorHelpers.h"

ASpiderbyteGameMode::ASpiderbyteGameMode()
{
	// Prefer the MetaHuman Blueprint if it exists; fall back to the bare C++ class.
	static ConstructorHelpers::FClassFinder<APawn> DonBP(TEXT("/Game/Spiderbyte/Characters/BP_Don"));
	if (DonBP.Succeeded())
	{
		DefaultPawnClass = DonBP.Class;
	}
	else
	{
		DefaultPawnClass = ADonCharacter::StaticClass();
	}
	HUDClass = ASpiderbyteHUD::StaticClass();
}

void ASpiderbyteGameMode::StartPlay()
{
	USpiderbytePerformance::ApplyStartupMode(this);
	Super::StartPlay();
	Director = GetWorld()->SpawnActor<AMissionDirector>();
}
