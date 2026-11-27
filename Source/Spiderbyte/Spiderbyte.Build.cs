using UnrealBuildTool;

public class Spiderbyte : ModuleRules
{
	public Spiderbyte(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		PublicDependencyModuleNames.AddRange(new string[] {
			"Core", "CoreUObject", "Engine", "InputCore",
			"EnhancedInput", "CableComponent", "Niagara"
		});
	}
}
