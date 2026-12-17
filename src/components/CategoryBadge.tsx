import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Radius } from '@/theme/tokens';

interface CategoryBadgeProps {
  icon: string;
  color: string;
  size?: number;
}

export function CategoryBadge({ icon, color, size = 40 }: CategoryBadgeProps) {
  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: Radius.md,
          backgroundColor: `${color}20`,
        },
      ]}
    >
      <Ionicons
        name={icon as keyof typeof Ionicons.glyphMap}
        size={Math.round(size * 0.5)}
        color={color}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});
