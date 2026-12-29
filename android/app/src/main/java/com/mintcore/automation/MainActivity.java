package com.mintcore.automation;

import android.content.Intent;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private String pendingTaskCommand;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppLauncherPlugin.class);
        registerPlugin(NativeSpeechPlugin.class);
        registerPlugin(ScreenAgentPlugin.class);
        registerPlugin(NativeSchedulerPlugin.class);
        super.onCreate(savedInstanceState);
        capturePendingCommand(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        capturePendingCommand(intent);
    }

    private void capturePendingCommand(Intent intent) {
        if (intent == null) return;
        String cmd = intent.getStringExtra(TaskAlarmReceiver.EXTRA_PENDING_COMMAND);
        if (cmd != null && !cmd.trim().isEmpty()) {
            pendingTaskCommand = cmd.trim();
            intent.removeExtra(TaskAlarmReceiver.EXTRA_PENDING_COMMAND);
        }
    }

    public String consumePendingTaskCommand() {
        String cmd = pendingTaskCommand;
        pendingTaskCommand = null;
        return cmd;
    }
}
