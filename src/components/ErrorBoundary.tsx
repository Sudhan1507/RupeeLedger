import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DarkColors, LightColors, Radius, Spacing } from '@/theme/tokens';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; isDark?: boolean },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(): void {
    // Intentionally avoid logging sensitive financial records or tokens.
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const colors = this.props.isDark ? DarkColors : LightColors;
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={[styles.title, { color: colors.danger }]}>Something went wrong</Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>{this.state.message}</Text>
        <Pressable
          onPress={this.handleReset}
          style={[styles.btn, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.btnText, { color: colors.primaryText }]}>Try Again</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xxl,
  },
  title: { fontSize: 20, fontWeight: '700', marginBottom: Spacing.sm },
  body: { fontSize: 14, textAlign: 'center', marginBottom: Spacing.xl },
  btn: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
  },
  btnText: { fontSize: 15, fontWeight: '700' },
});
