using UnrealBuildTool;

public class SpiderbyteTarget : TargetRules
{
	public SpiderbyteTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("Spiderbyte");
	}
}
