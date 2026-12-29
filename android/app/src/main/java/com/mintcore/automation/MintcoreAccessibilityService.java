package com.mintcore.automation;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import java.util.ArrayDeque;
import java.util.Locale;
import java.util.Queue;

public class MintcoreAccessibilityService extends AccessibilityService {

    private static volatile MintcoreAccessibilityService instance;

    public static MintcoreAccessibilityService getInstance() {
        return instance;
    }

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        instance = this;
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        // On-demand screen queries via getRootInActiveWindow()
    }

    @Override
    public void onInterrupt() {
        // Required override
    }

    @Override
    public boolean onUnbind(Intent intent) {
        instance = null;
        return super.onUnbind(intent);
    }

    @Override
    public void onDestroy() {
        instance = null;
        super.onDestroy();
    }

    public boolean clickByText(String text) {
        if (text == null || text.trim().isEmpty()) return false;
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return false;

        String target = text.trim().toLowerCase(Locale.ROOT);
        Queue<AccessibilityNodeInfo> queue = new ArrayDeque<>();
        queue.add(root);

        while (!queue.isEmpty()) {
            AccessibilityNodeInfo node = queue.poll();
            if (node == null) continue;

            boolean matches = false;
            CharSequence nodeText = node.getText();
            CharSequence desc = node.getContentDescription();
            if (nodeText != null && nodeText.toString().toLowerCase(Locale.ROOT).contains(target)) {
                matches = true;
            } else if (desc != null && desc.toString().toLowerCase(Locale.ROOT).contains(target)) {
                matches = true;
            }

            if (matches && node.isVisibleToUser()) {
                AccessibilityNodeInfo clickable = findClickableAncestor(node);
                if (clickable != null && clickable.performAction(AccessibilityNodeInfo.ACTION_CLICK)) {
                    return true;
                }
            }

            int count = node.getChildCount();
            for (int i = 0; i < count; i++) {
                AccessibilityNodeInfo child = node.getChild(i);
                if (child != null) {
                    queue.add(child);
                }
            }
        }
        return false;
    }

    private AccessibilityNodeInfo findClickableAncestor(AccessibilityNodeInfo node) {
        AccessibilityNodeInfo current = node;
        int depth = 0;
        while (current != null && depth < 6) {
            if (current.isClickable() && current.isEnabled()) {
                return current;
            }
            current = current.getParent();
            depth++;
        }
        return null;
    }

    public boolean typeText(String text) {
        if (text == null) return false;
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return false;

        AccessibilityNodeInfo targetNode = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
        if (targetNode == null || !targetNode.isEditable()) {
            targetNode = findFirstEditableNode(root);
        }
        if (targetNode == null) return false;

        targetNode.performAction(AccessibilityNodeInfo.ACTION_FOCUS);
        Bundle args = new Bundle();
        args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text);
        return targetNode.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
    }

    private AccessibilityNodeInfo findFirstEditableNode(AccessibilityNodeInfo root) {
        Queue<AccessibilityNodeInfo> queue = new ArrayDeque<>();
        queue.add(root);
        while (!queue.isEmpty()) {
            AccessibilityNodeInfo node = queue.poll();
            if (node == null) continue;
            if (node.isEditable() && node.isVisibleToUser()) {
                return node;
            }
            int count = node.getChildCount();
            for (int i = 0; i < count; i++) {
                AccessibilityNodeInfo child = node.getChild(i);
                if (child != null) {
                    queue.add(child);
                }
            }
        }
        return null;
    }

    public boolean performGlobalActionByName(String action) {
        if (action == null) return false;
        switch (action.trim().toLowerCase(Locale.ROOT)) {
            case "home":
                return performGlobalAction(GLOBAL_ACTION_HOME);
            case "back":
                return performGlobalAction(GLOBAL_ACTION_BACK);
            case "recents":
                return performGlobalAction(GLOBAL_ACTION_RECENTS);
            default:
                return false;
        }
    }

    public boolean openUrl(String url) {
        if (url == null || url.trim().isEmpty()) return false;
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url.trim()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
            return true;
        } catch (Exception ex) {
            return false;
        }
    }
}
