#include "SpiderbytePerformance.h"
#include "Spiderbyte.h"
#include "Engine/Engine.h"
#include "Engine/World.h"
#include "Misc/CommandLine.h"
#include "HAL/PlatformMemory.h"

ESpiderbyteMode USpiderbytePerformance::CurrentMode = ESpiderbyteMode::Balanced;
float USpiderbytePerformance::LastChangeTime = -100.f;

#define LOCTEXT_NAMESPACE "Spiderbyte"

FText USpiderbytePerformance::GetModeName(ESpiderbyteMode Mode)
{
	switch (Mode)
	{
	case ESpiderbyteMode::Ultra:        return LOCTEXT("ModeUltra", "Ultra");
	case ESpiderbyteMode::MacBookNeo:   return LOCTEXT("ModeNeo", "MacBook Neo");
	case ESpiderbyteMode::StreamServer: return LOCTEXT("ModeStream", "Stream server");
	default:                            return LOCTEXT("ModeBalanced", "Balanced");
	}
}

void USpiderbytePerformance::ApplyStartupMode(const UObject* WorldContext)
{
	const TCHAR* Cmd = FCommandLine::Get();
	ESpiderbyteMode Mode = ESpiderbyteMode::Balanced;

	if (FParse::Param(Cmd, TEXT("StreamServer")))      Mode = ESpiderbyteMode::StreamServer;
	else if (FParse::Param(Cmd, TEXT("NeoMode")))      Mode = ESpiderbyteMode::MacBookNeo;
	else if (FParse::Param(Cmd, TEXT("Ultra")))        Mode = ESpiderbyteMode::Ultra;
	else if (FParse::Param(Cmd, TEXT("Balanced")))     Mode = ESpiderbyteMode::Balanced;
	else
	{
#if PLATFORM_MAC
		// 8 GB unified memory or less = MacBook Neo class hardware.
		if (FPlatformMemory::GetConstants().TotalPhysicalGB <= 8) Mode = ESpiderbyteMode::MacBookNeo;
#else
		if (FPlatformMemory::GetConstants().TotalPhysicalGB >= 32) Mode = ESpiderbyteMode::Ultra;
#endif
	}
	ApplyMode(WorldContext, Mode);
}

void USpiderbytePerformance::ApplyMode(const UObject* WorldContext, ESpiderbyteMode Mode)
{
	UWorld* World = GEngine ? GEngine->GetWorldFromContextObject(WorldContext, EGetWorldErrorMode::ReturnNull) : nullptr;
	if (!World) return;
	CurrentMode = Mode;
	LastChangeTime = World->GetTimeSeconds();

	TArray<FString> Cmds = {
		// Realism stack stays on in every mode; only its quality scales.
		TEXT("r.DynamicGlobalIlluminationMethod 1"),
		TEXT("r.Shadow.Virtual.Enable 1"),
		TEXT("r.AntiAliasingMethod 4"),
	};

	switch (Mode)
	{
	case ESpiderbyteMode::Ultra:
	case ESpiderbyteMode::StreamServer:
		Cmds.Append({
			TEXT("sg.ViewDistanceQuality 3"), TEXT("sg.ShadowQuality 3"), TEXT("sg.GlobalIlluminationQuality 3"),
			TEXT("sg.ReflectionQuality 3"), TEXT("sg.PostProcessQuality 3"), TEXT("sg.TextureQuality 3"),
			TEXT("sg.EffectsQuality 3"), TEXT("sg.FoliageQuality 3"), TEXT("sg.ShadingQuality 3"),
			TEXT("r.ReflectionMethod 1"), TEXT("r.ScreenPercentage 100"), TEXT("t.MaxFPS 60"),
		});
		if (Mode == ESpiderbyteMode::StreamServer) Cmds.Add(TEXT("r.SetRes 1920x1080w"));
		break;

	case ESpiderbyteMode::MacBookNeo:
		Cmds.Append({
			// Keep Lumen GI + virtual shadows (the core of the look), trade resolution and distance.
			TEXT("sg.ViewDistanceQuality 1"), TEXT("sg.ShadowQuality 2"), TEXT("sg.GlobalIlluminationQuality 2"),
			TEXT("sg.ReflectionQuality 1"), TEXT("sg.PostProcessQuality 2"), TEXT("sg.TextureQuality 1"),
			TEXT("sg.EffectsQuality 1"), TEXT("sg.FoliageQuality 1"), TEXT("sg.ShadingQuality 2"),
			TEXT("r.ReflectionMethod 2"),          // screen-space reflections instead of Lumen reflections
			TEXT("r.ScreenPercentage 55"),         // TSR reconstructs to native Retina-scaled output
			TEXT("r.Streaming.PoolSize 1200"),     // stay well inside 8 GB unified memory
			TEXT("r.Nanite.MaxPixelsPerEdge 2"),
			TEXT("r.MotionBlurQuality 2"),
			TEXT("t.MaxFPS 30"),                   // steady 30 beats a jittery 45 on a fanless laptop
		});
		break;

	default: // Balanced
		Cmds.Append({
			TEXT("sg.ViewDistanceQuality 2"), TEXT("sg.ShadowQuality 2"), TEXT("sg.GlobalIlluminationQuality 2"),
			TEXT("sg.ReflectionQuality 2"), TEXT("sg.PostProcessQuality 2"), TEXT("sg.TextureQuality 2"),
			TEXT("sg.EffectsQuality 2"), TEXT("sg.FoliageQuality 2"), TEXT("sg.ShadingQuality 2"),
			TEXT("r.ReflectionMethod 1"), TEXT("r.ScreenPercentage 75"), TEXT("t.MaxFPS 60"),
		});
		break;
	}

	for (const FString& C : Cmds) GEngine->Exec(World, *C);
	UE_LOG(LogSpiderbyte, Log, TEXT("Performance mode: %s"), *GetModeName(Mode).ToString());
}

void USpiderbytePerformance::CycleMode(const UObject* WorldContext)
{
	const ESpiderbyteMode Next =
		CurrentMode == ESpiderbyteMode::Ultra ? ESpiderbyteMode::Balanced :
		CurrentMode == ESpiderbyteMode::Balanced ? ESpiderbyteMode::MacBookNeo : ESpiderbyteMode::Ultra;
	ApplyMode(WorldContext, Next);
}

#undef LOCTEXT_NAMESPACE
