// A screen with the app's background, safe areas and an optional header with a back button and a title.
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT, useTheme } from '../state/settings.js';
import { IconButton } from './Controls.js';
import { T } from './Text.js';

/** Light or dark status bar text while a screen is in front. */
export function useStatusBar(style) {
  useFocusEffect(useCallback(() => {
    setStatusBarStyle(style, true);
  }, [style]));
}

export function Header({ title, right, onBack, step, color }) {
  const { c } = useTheme();
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 10, paddingBottom: 10, paddingLeft: 10, paddingRight: 20, minHeight: 64 }}>
      <IconButton name="back" label={t('Back')} iconSize={22} color={color ?? c.text} onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))} />
      {title ? <T kind="display" weight={600} size={24} color={color} style={{ letterSpacing: -0.48, flex: 1 }} lines={1} accessibilityRole="header">{title}</T> : <View style={{ flex: 1 }} />}
      {step ? <T kind="mono" weight={500} size={11} dim upper>{step}</T> : null}
      {right}
    </View>
  );
}

/**
 * @param {object} p
 * @param {boolean} [p.scroll] content scrolls
 * @param {React.ReactNode} [p.footer] stays at the bottom above the keyboard (the main button)
 * @param {Function} [p.onScroll] for a list that shows more when scrolled to the end (useEndReached)
 */
export function Screen({ title, header = true, step, right, onBack, scroll = true, footer, children, bg, contentStyle, refreshControl, overlay, onScroll }) {
  const { c, dark } = useTheme();
  const insets = useSafeAreaInsets();
  useStatusBar(dark ? 'light' : 'dark');
  const Body = scroll ? ScrollView : View;
  const bodyProps = scroll
    ? { contentContainerStyle: [{ paddingBottom: 24 }, contentStyle], keyboardShouldPersistTaps: 'handled', refreshControl, onScroll, scrollEventThrottle: onScroll ? 250 : undefined }
    : { style: [{ flex: 1 }, contentStyle] };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: bg ?? c.bg }}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        {header ? <Header title={title} step={step} right={right} onBack={onBack} /> : null}
        <Body style={{ flex: 1 }} {...bodyProps}>{children}</Body>
        {footer ? <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 16) + 8 }}>{footer}</View> : <View style={{ height: insets.bottom }} />}
      </View>
      {overlay}
    </KeyboardAvoidingView>
  );
}
