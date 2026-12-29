package com.mintcore.automation;

import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ScreenAgent")
public class ScreenAgentPlugin extends Plugin {

    @PluginMethod
    public void isAccessibilityEnabled(PluginCall call) {
        boolean enabled = MintcoreAccessibilityService.getInstance() != null;
        if (!enabled) {
            try {
                String setting = Settings.Secure.getString(
                    getContext().getContentResolver(),
                    Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
                );
                if (setting != null && setting.contains(getContext().getPackageName())) {
                    enabled = true;
                }
            } catch (Exception ignored) {
            }
        }
        JSObject result = new JSObject();
        result.put("enabled", enabled);
        call.resolve(result);
    }

    @PluginMethod
    public void openAccessibilitySettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject ok = new JSObject();
            ok.put("ok", true);
            call.resolve(ok);
        } catch (Exception ex) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("reason", ex.getMessage() != null ? ex.getMessage() : "Unable to open settings");
            call.resolve(fail);
        }
    }

    @PluginMethod
    public void clickByText(PluginCall call) {
        String text = call.getString("text", "");
        MintcoreAccessibilityService service = MintcoreAccessibilityService.getInstance();
        if (service == null) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("reason", "ACCESSIBILITY_DISABLED: Enable MINTCORE Accessibility Service in Settings");
            call.resolve(fail);
            return;
        }
        boolean clicked = service.clickByText(text);
        JSObject res = new JSObject();
        res.put("ok", clicked);
        if (!clicked) {
            res.put("reason", "NODE_NOT_FOUND: Could not find clickable text \"" + text + "\"");
        }
        call.resolve(res);
    }

    @PluginMethod
    public void typeText(PluginCall call) {
        String text = call.getString("text", "");
        MintcoreAccessibilityService service = MintcoreAccessibilityService.getInstance();
        if (service == null) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("reason", "ACCESSIBILITY_DISABLED: Enable MINTCORE Accessibility Service in Settings");
            call.resolve(fail);
            return;
        }
        boolean typed = service.typeText(text);
        JSObject res = new JSObject();
        res.put("ok", typed);
        if (!typed) {
            res.put("reason", "INPUT_NOT_FOUND: No editable input field found on screen");
        }
        call.resolve(res);
    }

    @PluginMethod
    public void globalAction(PluginCall call) {
        String action = call.getString("action", "");
        MintcoreAccessibilityService service = MintcoreAccessibilityService.getInstance();
        if (service == null) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("reason", "ACCESSIBILITY_DISABLED: Enable MINTCORE Accessibility Service in Settings");
            call.resolve(fail);
            return;
        }
        boolean performed = service.performGlobalActionByName(action);
        JSObject res = new JSObject();
        res.put("ok", performed);
        if (!performed) {
            res.put("reason", "GLOBAL_ACTION_FAILED: Unsupported or failed action \"" + action + "\"");
        }
        call.resolve(res);
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || url.trim().isEmpty()) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("reason", "INVALID_URL: Empty URL");
            call.resolve(fail);
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url.trim()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject ok = new JSObject();
            ok.put("ok", true);
            call.resolve(ok);
        } catch (Exception ex) {
            JSObject fail = new JSObject();
            fail.put("ok", false);
            fail.put("reason", "OPEN_URL_FAILED: " + (ex.getMessage() != null ? ex.getMessage() : url));
            call.resolve(fail);
        }
    }
}
