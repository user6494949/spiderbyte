#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "SpiderbyteGameMode.generated.h"

class AMissionDirector;

UCLASS()
class SPIDERBYTE_API ASpiderbyteGameMode : public AGameModeBase
{
	GENERATED_BODY()

public:
	ASpiderbyteGameMode();
	virtual void StartPlay() override;

	UPROPERTY(BlueprintReadOnly, Category = "Spiderbyte") TObjectPtr<AMissionDirector> Director;
};
