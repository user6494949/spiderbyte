#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "MissionDirector.generated.h"

class AGlitchDrone;
class ADonCharacter;

/** Plain aggregate so lines can be written as { TEXT("Who"), TEXT("What") }. */
struct FLineSpec { const TCHAR* Speaker; const TCHAR* Text; };

USTRUCT(BlueprintType)
struct FDialogueLine
{
	GENERATED_BODY()
	UPROPERTY(BlueprintReadOnly) FText Speaker;
	UPROPERTY(BlueprintReadOnly) FText Line;
	UPROPERTY(BlueprintReadOnly) float Duration = 3.f;
};

UENUM(BlueprintType)
enum class EMissionStage : uint8
{
	Intro,
	ReachLab,
	FultonMarket,
	CourierChase,
	Warden,
	Outro,
	FreeRoam
};

/**
 * Chapter 1 "Boot Sequence". Mission locations come from actors tagged in the
 * map (SB_LabRoof, SB_FultonMarket, SB_CourierPath_0..7, SB_WardenArena).
 * If a tag is missing it falls back to points found around the player, so the
 * chapter runs in any city map.
 */
UCLASS()
class SPIDERBYTE_API AMissionDirector : public AActor
{
	GENERATED_BODY()

public:
	AMissionDirector();
	virtual void Tick(float DeltaSeconds) override;
	virtual void BeginPlay() override;

	void OnPlayerDefeated();

	UPROPERTY(BlueprintReadOnly, Category = "Mission") EMissionStage Stage = EMissionStage::Intro;
	UPROPERTY(BlueprintReadOnly, Category = "Mission") FText Objective;
	UPROPERTY(BlueprintReadOnly, Category = "Mission") bool bHasMarker = false;
	UPROPERTY(BlueprintReadOnly, Category = "Mission") FVector MarkerLocation = FVector::ZeroVector;
	UPROPERTY(BlueprintReadOnly, Category = "Mission") bool bChapterComplete = false;

	bool GetCurrentLine(FDialogueLine& Out) const;

	/** BP hook: play VO, music stingers, cinematic cameras per stage. */
	UFUNCTION(BlueprintImplementableEvent, Category = "Mission") void OnStageChanged(EMissionStage NewStage);
	UFUNCTION(BlueprintImplementableEvent, Category = "Mission") void OnDialogueLine(const FDialogueLine& Line);

private:
	void Say(std::initializer_list<FLineSpec> Lines, TFunction<void()> Then = nullptr);
	void SetStage(EMissionStage NewStage);
	bool FindTagged(FName Tag, FVector& Out) const;
	FVector FindRooftopNear(const FVector& Around, float MinDist, float MaxDist) const;
	AGlitchDrone* SpawnDrone(const FVector& At, uint8 InRole, const TArray<FVector>& Path = TArray<FVector>());
	int32 AliveCount() const;
	void StartCourier();

	UPROPERTY() TObjectPtr<ADonCharacter> Don;
	TArray<TWeakObjectPtr<AGlitchDrone>> Tracked;
	TWeakObjectPtr<AGlitchDrone> Courier;
	TWeakObjectPtr<AGlitchDrone> Boss;

	TArray<FDialogueLine> Queue;
	float LineTimer = 0.f;
	TFunction<void()> OnQueueDone;

	bool bSpawnedWave = false;
	bool bBossReinforced = false;
	float TimeLimit = 0.f;
};
