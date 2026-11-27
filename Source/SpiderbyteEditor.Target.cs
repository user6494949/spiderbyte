using UnrealBuildTool;

public class SpiderbyteEditorTarget : TargetRules
{
	public SpiderbyteEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("Spiderbyte");
	}
}
