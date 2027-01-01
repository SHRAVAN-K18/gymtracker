import { Href, router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  RefreshControl,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/text';
import { Chevron, LoadingState, Screen } from '@/components/ui';
import { Colors, Fonts, FontSize, Radius, Spacing } from '@/constants/theme';
import { useTemplates } from '@/hooks/use-templates';
import { calculateWeekStreak, useWorkoutHistory } from '@/hooks/use-workout-history';
import { toKey } from '@/lib/dates';
import { FREE_TEMPLATE_LIMIT, PAYMENTS_LIVE, showUpgrade, TEMPLATE_LIMIT_MESSAGE } from '@/lib/premium';
import { usePremium } from '@/lib/premium-context';
import { supabase } from '@/lib/supabase';
import { Template, WorkoutSession } from '@/lib/types';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// How much of the next workout shows above the tab bar.
const PEEK = 92;

type Week = {
  days: { name: string; trained: boolean; isToday: boolean }[];
  count: number;
  volume: number;
  streak: number;
};

// One workout fills the screen at a time. Swipe up for the next: each template
// is a page, and the last page starts an empty workout.
export default function HomeScreen() {
  const { sessions, loading, error, reload } = useWorkoutHistory(60);
  const { templates, loading: templatesLoading, reload: reloadTemplates } = useTemplates();
  const { isPremium } = usePremium();

  // Which button is starting a workout: 'blank', a template id, or null.
  const [starting, setStarting] = useState<'blank' | number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [height, setHeight] = useState(0);
  const [page, setPage] = useState(0);
  const [focused, setFocused] = useState(true);
  const [scrollY] = useState(() => new Animated.Value(0));
  const firstFocus = useRef(true);

  // Refresh when coming back to this screen (skip the initial focus, the hooks already load).
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      if (firstFocus.current) {
        firstFocus.current = false;
      } else {
        reload();
        reloadTemplates();
      }
      return () => setFocused(false);
    }, [reload, reloadTemplates])
  );

  const week = useMemo(() => summariseWeek(sessions), [sessions]);

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([reload(), reloadTemplates()]);
    setRefreshing(false);
  }

  async function startWorkout(template?: Template) {
    if (starting !== null) return;
    setStarting(template ? template.id : 'blank');

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setStarting(null);
      Alert.alert('Not logged in', 'Please log in again.');
      return;
    }

    // Local date (not UTC), so a workout after midnight lands on the right day.
    const { data: newSession, error: insertError } = await supabase
      .from('workout_sessions')
      .insert({ user_id: user.id, workout_date: toKey(new Date()) })
      .select('id')
      .single();

    setStarting(null);

    if (insertError || !newSession) {
      Alert.alert('Error', insertError?.message ?? 'Could not start a workout.');
      return;
    }

    router.push({
      pathname: '/exercises',
      params: {
        sessionId: newSession.id.toString(),
        ...(template ? { templateId: template.id.toString() } : {}),
      },
    });
  }

  function createTemplate() {
    if (PAYMENTS_LIVE && !isPremium && templates.length >= FREE_TEMPLATE_LIMIT) {
      showUpgrade(TEMPLATE_LIMIT_MESSAGE);
    } else {
      router.push('/template-edit' as Href);
    }
  }

  const pageCount = templates.length + 1;
  const interval = height - PEEK;
  const current = Math.min(page, pageCount - 1);

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (interval <= 0) return;
    setPage(Math.max(0, Math.round(event.nativeEvent.contentOffset.y / interval)));
  }

  const waiting = (loading && sessions.length === 0) || (templatesLoading && templates.length === 0);

  return (
    <Screen onLayout={(event) => setHeight(Math.round(event.nativeEvent.layout.height))}>
      {focused && !waiting && current % 2 === 1 && <StatusBar style="dark" />}
      {waiting || height === 0 ? (
        <LoadingState />
      ) : (
        <Animated.ScrollView
          showsVerticalScrollIndicator={false}
          snapToInterval={interval}
          disableIntervalMomentum
          decelerationRate="fast"
          scrollEventThrottle={16}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
            useNativeDriver: true,
            listener: onScroll,
          })}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.text}
              colors={[Colors.text]}
              progressBackgroundColor={Colors.surfaceElevated}
            />
          }>
          {templates.map((template, index) => {
            const lift = topLift(sessions, template);
            const count = template.exercises.length;
            return (
              <Page
                key={template.id}
                index={index}
                current={current}
                pageCount={pageCount}
                height={height}
                scrollY={scrollY}
                title={template.name}
                detail={`${count} ${count === 1 ? 'exercise' : 'exercises'}`}
                detailAction="Edit"
                onDetail={() => router.push(`/template-edit?templateId=${template.id}` as Href)}
                number={lift ? String(lift.weight) : String(count)}
                numberLabel={lift ? `${lift.name}, kg` : count === 1 ? 'exercise to log' : 'exercises to log'}
                numberNote={lift ? `Last time × ${lift.reps}` : 'Not logged yet'}
                week={week}
                error={error && sessions.length === 0 ? error : null}
                onRetry={reload}
                startLabel="Start workout"
                starting={starting === template.id}
                disabled={starting !== null}
                onStart={() => startWorkout(template)}
                secondLabel="Start empty instead"
                onSecond={() => startWorkout()}
              />
            );
          })}
          <Page
            index={templates.length}
            current={current}
            pageCount={pageCount}
            height={height}
            scrollY={scrollY}
            title="Empty workout"
            detail="Add exercises as you go"
            number={String(week.count)}
            numberLabel={week.count === 1 ? 'workout this week' : 'workouts this week'}
            numberNote={`${formatVolume(week.volume)} kg lifted`}
            week={week}
            error={error && sessions.length === 0 ? error : null}
            onRetry={reload}
            startLabel="Start empty workout"
            starting={starting === 'blank'}
            disabled={starting !== null}
            onStart={() => startWorkout()}
            secondLabel="Create a template"
            onSecond={createTemplate}
          />
        </Animated.ScrollView>
      )}
    </Screen>
  );
}

function Page({
  index,
  current,
  pageCount,
  height,
  scrollY,
  title,
  detail,
  detailAction,
  onDetail,
  number,
  numberLabel,
  numberNote,
  week,
  error,
  onRetry,
  startLabel,
  starting,
  disabled,
  onStart,
  secondLabel,
  onSecond,
}: {
  index: number;
  current: number;
  pageCount: number;
  height: number;
  scrollY: Animated.Value;
  title: string;
  detail: string;
  detailAction?: string;
  onDetail?: () => void;
  number: string;
  numberLabel: string;
  numberNote: string;
  week: Week;
  error: string | null;
  onRetry: () => void;
  startLabel: string;
  starting: boolean;
  disabled: boolean;
  onStart: () => void;
  secondLabel: string;
  onSecond: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();

  // Pages alternate black and white, so the next one always shows as a sheet.
  const white = index % 2 === 1;
  const ground = white ? Colors.primary : Colors.background;
  const ink = white ? Colors.primaryText : Colors.text;
  const quiet = white ? Colors.inkMuted : Colors.textSecondary;

  const interval = height - PEEK;
  const last = index === pageCount - 1;
  const active = index === current;
  const top = insets.top + Spacing.md;

  // The number takes the room that's left, up to half the width per digit.
  const room = interval - top - 320 * Math.max(1, Math.min(fontScale, 1.3));
  const fit = (width - Spacing.lg * 2) / (Math.max(2, number.length) * 0.6);
  const numberSize = Math.round(Math.max(72, Math.min(room, fit, 250)));

  // While a page peeks, its title sits near its top edge; it settles below the
  // status bar as the page comes up.
  const settle =
    index === 0
      ? 0
      : scrollY.interpolate({
          inputRange: [(index - 1) * interval, index * interval],
          outputRange: [Spacing.lg + 4 - top, 0],
          extrapolate: 'clamp',
        });

  return (
    <View
      style={{ height: last ? height : interval, backgroundColor: white ? Colors.background : Colors.primary }}
      // Only the page on screen is read out.
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}>
      <View
        style={[
          styles.page,
          { backgroundColor: ground, paddingTop: top, paddingBottom: last ? PEEK : Spacing.md },
          index > 0 && styles.sheet,
        ]}>
        <Animated.View style={[styles.titleRow, { transform: [{ translateY: settle }] }]}>
          <Text
            style={[styles.title, { color: ink }]}
            numberOfLines={active ? 2 : 1}
            maxFontSizeMultiplier={1.15}
            accessibilityRole="header">
            {title}
          </Text>
          {active ? (
            <View style={styles.dots}>
              {Array.from({ length: pageCount }, (_, i) => (
                <View
                  key={i}
                  style={[styles.dot, { backgroundColor: ink }, i === index ? styles.dotActive : styles.dotQuiet]}
                />
              ))}
            </View>
          ) : (
            <View style={styles.peekChevron}>
              <Chevron direction="up" color={ink} size={13} />
            </View>
          )}
        </Animated.View>

        <Pressable
          onPress={onDetail}
          disabled={!onDetail}
          style={styles.detail}
          accessibilityRole={onDetail ? 'button' : 'text'}
          accessibilityLabel={onDetail ? `${detail}. Edit ${title}` : detail}>
          <Text style={[styles.detailText, { color: quiet }]}>{detail}</Text>
          {detailAction && <Text style={[styles.detailAction, { color: ink }]}>{detailAction}</Text>}
        </Pressable>

        {error ? (
          <View style={styles.middle}>
            <Text style={[styles.errorTitle, { color: ink }]}>Couldn’t load your workouts</Text>
            <Text style={[styles.detailText, { color: quiet }]}>
              Check your connection. You can still start a workout.
            </Text>
            <Pressable onPress={onRetry} style={styles.second} accessibilityRole="button">
              <Text style={[styles.secondText, { color: ink }]}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.middle}>
              <Text
                style={[
                  styles.number,
                  {
                    color: ink,
                    fontSize: numberSize,
                    lineHeight: Math.round(numberSize * 1.02),
                    letterSpacing: -numberSize * 0.04,
                    // Line the digits up with the text below them.
                    marginLeft: -numberSize * 0.03,
                  },
                ]}
                numberOfLines={1}
                allowFontScaling={false}>
                {number}
              </Text>
              <View style={styles.numberRow}>
                <Text style={[styles.numberLabel, { color: ink }]} numberOfLines={1}>
                  {numberLabel}
                </Text>
                <Text style={[styles.numberNote, { color: ink }]}>{numberNote}</Text>
              </View>
            </View>

            <View
              accessible
              accessibilityLabel={`${weekLine(week)}. Trained: ${
                week.days.filter((d) => d.trained).map((d) => d.name).join(', ') || 'no days yet'
              }`}>
              <View style={styles.week}>
                {week.days.map((day) => (
                  <View key={day.name} style={styles.day}>
                    <View style={[styles.bar, { backgroundColor: ink }, !day.trained && styles.barQuiet]} />
                    <Text style={[styles.dayLetter, { color: day.isToday ? ink : quiet }, day.isToday && styles.today]}>
                      {day.name[0]}
                    </Text>
                  </View>
                ))}
              </View>
              <Text style={[styles.weekText, { color: quiet }]}>{weekLine(week)}</Text>
            </View>
          </>
        )}

        <Pressable
          onPress={onStart}
          disabled={disabled}
          style={({ pressed }) => [styles.start, { backgroundColor: ink }, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`${startLabel}: ${title}`}>
          {starting ? (
            <ActivityIndicator color={ground} />
          ) : (
            <Text style={[styles.startText, { color: ground }]}>{startLabel}</Text>
          )}
        </Pressable>
        <Pressable
          onPress={onSecond}
          disabled={disabled}
          style={({ pressed }) => [styles.second, pressed && styles.pressed]}
          accessibilityRole="button">
          <Text style={[styles.secondText, { color: ink }]}>{secondLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function summariseWeek(sessions: WorkoutSession[]): Week {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = toKey(today);
  const trained = new Set(sessions.map((s) => s.workout_date));

  // Week runs Monday to Sunday.
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const mondayKey = toKey(monday);
  const thisWeek = sessions.filter((s) => s.workout_date >= mondayKey);

  return {
    days: DAY_NAMES.map((name, i) => {
      const day = new Date(monday);
      day.setDate(monday.getDate() + i);
      const key = toKey(day);
      return { name, trained: trained.has(key), isToday: key === todayKey };
    }),
    count: thisWeek.length,
    volume: thisWeek.reduce(
      (sum, s) => sum + s.workout_sets.reduce((acc, set) => acc + Number(set.weight) * Number(set.reps), 0),
      0
    ),
    streak: calculateWeekStreak(sessions),
  };
}

// Heaviest set from the last workout that included any of the template's exercises.
function topLift(sessions: WorkoutSession[], template: Template) {
  const ids = new Set(template.exercises.map((e) => Number(e.id)));
  for (const session of sessions) {
    const sets = session.workout_sets.filter((s) => ids.has(Number(s.exercise_id)));
    if (sets.length === 0) continue;
    const best = sets.reduce((a, b) =>
      Number(b.weight) > Number(a.weight) ||
      (Number(b.weight) === Number(a.weight) && Number(b.reps) > Number(a.reps))
        ? b
        : a
    );
    return { name: best.exercise?.name ?? 'Top lift', weight: Number(best.weight), reps: Number(best.reps) };
  }
  return null;
}

function weekLine(week: Week) {
  return `${week.count} ${week.count === 1 ? 'workout' : 'workouts'} this week, ${week.streak} week streak`;
}

function formatVolume(kg: number) {
  if (kg >= 1000) return `${(kg / 1000).toFixed(1)}k`;
  return String(Math.round(kg));
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  pressed: {
    opacity: 0.75,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  title: {
    flex: 1,
    fontFamily: Fonts.display,
    fontSize: 44,
    lineHeight: 46,
    letterSpacing: -1.3,
  },
  dots: {
    gap: 6,
    paddingTop: 8,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  dotActive: {
    height: 24,
  },
  dotQuiet: {
    opacity: 0.35,
  },
  peekChevron: {
    width: 24,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detail: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.md,
    minHeight: 48,
  },
  detailText: {
    fontSize: FontSize.md,
  },
  detailAction: {
    fontSize: FontSize.md,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  middle: {
    flex: 1,
    justifyContent: 'center',
  },
  number: {
    fontFamily: Fonts.display,
  },
  numberRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  numberLabel: {
    flex: 1,
    fontSize: FontSize.lg,
    fontWeight: '600',
  },
  numberNote: {
    fontSize: FontSize.lg,
    fontWeight: '600',
  },
  errorTitle: {
    fontFamily: Fonts.display,
    fontSize: FontSize.xxl,
    marginBottom: Spacing.sm,
  },
  week: {
    flexDirection: 'row',
    gap: 6,
  },
  day: {
    flex: 1,
    gap: 4,
  },
  bar: {
    height: 8,
    borderRadius: 4,
  },
  barQuiet: {
    opacity: 0.22,
  },
  dayLetter: {
    fontSize: FontSize.xs,
    textAlign: 'center',
    fontWeight: '500',
  },
  today: {
    fontWeight: '700',
  },
  weekText: {
    fontSize: FontSize.sm,
    marginTop: 2,
  },
  start: {
    minHeight: 68,
    marginTop: Spacing.md,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  startText: {
    includeFontPadding: false,
    marginBottom: 3,
    fontFamily: Fonts.display,
    fontSize: FontSize.xl,
  },
  second: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondText: {
    fontSize: FontSize.md,
    fontWeight: '600',
  },
});
