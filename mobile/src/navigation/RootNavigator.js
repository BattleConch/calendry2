import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { View, Text } from "react-native";
import { colors, fonts } from "../lib/theme";
import { useAuth } from "../lib/auth";
import { TagsProvider } from "../lib/tags";
import AuthScreen from "../screens/AuthScreen";
import CalendarScreen from "../screens/CalendarScreen";
import TasksScreen from "../screens/TasksScreen";
import NotesScreen from "../screens/NotesScreen";
import SettingsScreen from "../screens/SettingsScreen";

const Tab = createBottomTabNavigator();

function TabIcon({ label, focused }) {
  return (
    <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 11, color: focused ? colors.today : colors.textMuted }}>
      {label}
    </Text>
  );
}

function AppTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.hairline, height: 84, paddingTop: 8 },
        animation: "shift",
      }}
    >
      <Tab.Screen name="Calendar" component={CalendarScreen} options={{ tabBarLabel: ({ focused }) => <TabIcon label="Calendar" focused={focused} /> }} />
      <Tab.Screen name="Tasks" component={TasksScreen} options={{ tabBarLabel: ({ focused }) => <TabIcon label="Tasks" focused={focused} /> }} />
      <Tab.Screen name="Notes" component={NotesScreen} options={{ tabBarLabel: ({ focused }) => <TabIcon label="Notes" focused={focused} /> }} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ tabBarLabel: ({ focused }) => <TabIcon label="Settings" focused={focused} /> }} />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  const { user } = useAuth();

  if (user === null) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.appBg, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontFamily: fonts.heading, fontSize: 24, color: colors.textPrimary }}>Calendry</Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      {user ? (
        <TagsProvider>
          <AppTabs />
        </TagsProvider>
      ) : (
        <AuthScreen />
      )}
    </NavigationContainer>
  );
}
