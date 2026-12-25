package expo.modules.dynamicicon

import android.content.ComponentName
import android.content.pm.PackageManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DynamicIconModule : Module() {
  private val aliasMap = mapOf(
    "dark" to ".MainActivityDark",
    "light" to ".MainActivityLight",
    "newyear" to ".MainActivityNewYear",
    "amethyst" to ".MainActivityAmethyst",
    "sunset" to ".MainActivitySunset",
    "space" to ".MainActivitySpace",
    "ice" to ".MainActivityIce",
    "google" to ".MainActivityGoogle"
  )

  override fun definition() = ModuleDefinition {
    Name("DynamicIcon")

    AsyncFunction("setIcon") { iconName: String ->
      val context = appContext.reactContext
        ?: throw IllegalStateException("React context not found")
      val targetSuffix = aliasMap[iconName]
        ?: throw IllegalArgumentException("Unknown app icon: $iconName")

      val pm = context.packageManager
      val pkg = context.packageName
      val targetComponent = ComponentName(pkg, "$pkg$targetSuffix")

      // Enable the new launcher alias first so the launcher never sees zero enabled icons
      pm.setComponentEnabledSetting(
        targetComponent,
        PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
        PackageManager.DONT_KILL_APP
      )

      for ((id, suffix) in aliasMap) {
        if (id == iconName) continue
        val comp = ComponentName(pkg, "$pkg$suffix")
        val state = pm.getComponentEnabledSetting(comp)
        if (state != PackageManager.COMPONENT_ENABLED_STATE_DISABLED) {
          pm.setComponentEnabledSetting(
            comp,
            PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
            PackageManager.DONT_KILL_APP
          )
        }
      }

      true
    }

    AsyncFunction("getIcon") {
      val context = appContext.reactContext
        ?: return@AsyncFunction "light"
      val pm = context.packageManager
      val pkg = context.packageName

      for ((id, suffix) in aliasMap) {
        val comp = ComponentName(pkg, "$pkg$suffix")
        val state = pm.getComponentEnabledSetting(comp)
        if (state == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
          return@AsyncFunction id
        }
      }

      "light"
    }
  }
}
