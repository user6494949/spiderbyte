#pragma once

#include "CoreMinimal.h"
#include "Kismet/BlueprintFunctionLibrary.h"
#include "SpiderbytePerformance.generated.h"

UENUM(BlueprintType)
enum class ESpiderbyteMode : uint8
{
	Ultra,        // high-end desktop GPU: everything on
	Balanced,     // mid-range PC / M-series Pro and Max
	MacBookNeo,   // MacBook Neo (A18 Pro, 8 GB unified memory): 30 fps, upscaled, memory-safe
	StreamServer  // cloud GPU running Pixel Streaming for the website
};

UCLASS()
class SPIDERBYTE_API USpiderbytePerformance : public UBlueprintFunctionLibrary
{
	GENERATED_BODY()

public:
	/** Picks a mode from the command line (-NeoMode, -Balanced, -Ultra, -StreamServer) or the hardware. */
	static void ApplyStartupMode(const UObject* WorldContext);

	UFUNCTION(BlueprintCallable, Category = "Spiderbyte|Performance", meta = (WorldContext = "WorldContext"))
	static void ApplyMode(const UObject* WorldContext, ESpiderbyteMode Mode);

	UFUNCTION(BlueprintCallable, Category = "Spiderbyte|Performance", meta = (WorldContext = "WorldContext"))
	static void CycleMode(const UObject* WorldContext);

	UFUNCTION(BlueprintPure, Category = "Spiderbyte|Performance")
	static ESpiderbyteMode GetMode() { return CurrentMode; }

	static FText GetModeName(ESpiderbyteMode Mode);
	static float LastChangeTime;

private:
	static ESpiderbyteMode CurrentMode;
};
