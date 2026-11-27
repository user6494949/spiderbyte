#include "SpiderbyteHUD.h"
#include "DonCharacter.h"
#include "CombatComponent.h"
#include "MissionDirector.h"
#include "SpiderbyteGameMode.h"
#include "SpiderbytePerformance.h"

#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "CanvasItem.h"
#include "Kismet/GameplayStatics.h"

static const FLinearColor Cyan(0.18f, 0.90f, 0.84f, 1.f);
static const FLinearColor Ink(0.92f, 0.96f, 1.f, 1.f);
static const FLinearColor Shade(0.02f, 0.03f, 0.07f, 0.72f);
static const FLinearColor Danger(1.f, 0.30f, 0.22f, 1.f);

void ASpiderbyteHUD::Panel(float X, float Y, float W, float H, const FLinearColor& Color)
{
	FCanvasTileItem Tile(FVector2D(X, Y), FVector2D(W, H), Color);
	Tile.BlendMode = SE_BLEND_Translucent;
	Canvas->DrawItem(Tile);
}

void ASpiderbyteHUD::Text(const FString& S, float X, float Y, const FLinearColor& Color, float Scale, UFont* Font)
{
	FCanvasTextItem T(FVector2D(X, Y), FText::FromString(S), Font ? Font : GEngine->GetMediumFont(), Color);
	T.Scale = FVector2D(Scale, Scale);
	T.EnableShadow(FLinearColor(0, 0, 0, 0.6f));
	Canvas->DrawItem(T);
}

void ASpiderbyteHUD::DrawHUD()
{
	Super::DrawHUD();
	ADonCharacter* Don = Cast<ADonCharacter>(GetOwningPawn());
	if (!Don || !Canvas) return;
	const float W = Canvas->ClipX, H = Canvas->ClipY, U = H / 1080.f; // scale with resolution
	ASpiderbyteGameMode* GM = GetWorld()->GetAuthGameMode<ASpiderbyteGameMode>();
	AMissionDirector* Dir = GM ? GM->Director.Get() : nullptr;

	// Threat warning: red edge vignette.
	if (Don->SenseAlpha > 0.f)
	{
		const FLinearColor C(Danger.R, Danger.G, Danger.B, 0.35f * Don->SenseAlpha);
		Panel(0, 0, W, 10 * U, C); Panel(0, H - 10 * U, W, 10 * U, C);
		Panel(0, 0, 10 * U, H, C); Panel(W - 10 * U, 0, 10 * U, H, C);
	}

	// Objective (top-left).
	if (Dir && !Dir->Objective.IsEmpty())
	{
		Panel(32 * U, 32 * U, 4 * U, 64 * U, Cyan);
		Panel(36 * U, 32 * U, 520 * U, 64 * U, Shade);
		Text(Dir->bChapterComplete ? TEXT("CHAPTER 1 COMPLETE") : TEXT("CHAPTER 1 · BOOT SEQUENCE"), 52 * U, 38 * U, Cyan, 0.9f * U);
		Text(Dir->Objective.ToString(), 52 * U, 62 * U, Ink, 1.1f * U);
	}

	// Health + focus (top-right).
	const float BW = 300 * U, BX = W - BW - 32 * U;
	Panel(BX, 40 * U, BW, 8 * U, FLinearColor(1, 1, 1, 0.12f));
	Panel(BX, 40 * U, BW * (Don->Health / Don->MaxHealth), 8 * U, Danger);
	Panel(BX, 56 * U, BW, 6 * U, FLinearColor(1, 1, 1, 0.12f));
	Panel(BX, 56 * U, BW * (Don->Focus / 100.f), 6 * U, Cyan);
	if (Don->Focus >= 100.f) Text(TEXT("Focus ready · R to heal"), BX, 68 * U, Cyan, 0.85f * U);

	// Combo counter.
	const int32 Combo = Don->Combat->Combo;
	ComboFade = FMath::FInterpTo(ComboFade, Combo > 1 ? 1.f : 0.f, GetWorld()->GetDeltaSeconds(), 10.f);
	if (ComboFade > 0.01f) Text(FString::Printf(TEXT("x%d"), FMath::Max(Combo, 1)), W - 170 * U, H * 0.42f, FLinearColor(Cyan.R, Cyan.G, Cyan.B, ComboFade), 2.6f * U, GEngine->GetLargeFont());

	// Objective marker with distance.
	if (Dir && Dir->bHasMarker)
	{
		FVector S = Project(Dir->MarkerLocation, false);
		const FVector CamFwd = Don->GetCameraForward();
		const bool bBehind = FVector::DotProduct(Dir->MarkerLocation - Don->FollowCameraLocation(), CamFwd) < 0.f;
		float X = bBehind ? W - S.X : S.X, Y = bBehind ? H - 60 * U : S.Y;
		X = FMath::Clamp(X, 40 * U, W - 40 * U); Y = FMath::Clamp(Y, 140 * U, H - 40 * U);
		Panel(X - 9 * U, Y - 9 * U, 18 * U, 18 * U, Cyan);
		Panel(X - 5 * U, Y - 5 * U, 10 * U, 10 * U, Shade);
		const int32 Meters = FMath::RoundToInt(FVector::Dist(Don->GetActorLocation(), Dir->MarkerLocation) / 100.f);
		Text(FString::Printf(TEXT("%d m"), Meters), X - 20 * U, Y + 14 * U, Cyan, 0.9f * U);
	}

	// Comms / subtitles (bottom-left).
	FDialogueLine Line;
	if (Dir && Dir->GetCurrentLine(Line))
	{
		Panel(32 * U, H - 150 * U, 760 * U, 110 * U, Shade);
		Panel(32 * U, H - 150 * U, 760 * U, 2 * U, FLinearColor(Cyan.R, Cyan.G, Cyan.B, 0.5f));
		Text(Line.Speaker.ToString(), 52 * U, H - 140 * U, Cyan, 0.95f * U);
		// Simple word wrap.
		FString Rest = Line.Line.ToString(), Row; float Yy = H - 112 * U;
		TArray<FString> Words; Rest.ParseIntoArray(Words, TEXT(" "));
		for (const FString& Wd : Words)
		{
			if (Row.Len() + Wd.Len() > 70) { Text(Row, 52 * U, Yy, Ink, 1.05f * U); Yy += 26 * U; Row.Reset(); }
			Row += (Row.IsEmpty() ? TEXT("") : TEXT(" ")) + Wd;
		}
		if (!Row.IsEmpty()) Text(Row, 52 * U, Yy, Ink, 1.05f * U);
	}

	// Brief toast when the performance mode changes (F10).
	if (GetWorld()->GetTimeSeconds() - USpiderbytePerformance::LastChangeTime < 2.5f)
	{
		Text(FString::Printf(TEXT("Graphics: %s"), *USpiderbytePerformance::GetModeName(USpiderbytePerformance::GetMode()).ToString()), W * 0.5f - 90 * U, 40 * U, Ink, 1.f * U);
	}
}
