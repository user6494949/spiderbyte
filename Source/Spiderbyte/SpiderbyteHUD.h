#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "SpiderbyteHUD.generated.h"

/** Minimal, cinematic HUD drawn on the canvas. Replace with UMG widgets later if desired. */
UCLASS()
class SPIDERBYTE_API ASpiderbyteHUD : public AHUD
{
	GENERATED_BODY()

public:
	virtual void DrawHUD() override;

private:
	void Panel(float X, float Y, float W, float H, const FLinearColor& Color);
	void Text(const FString& S, float X, float Y, const FLinearColor& Color, float Scale = 1.f, UFont* Font = nullptr);
	float ComboFade = 0.f;
};
