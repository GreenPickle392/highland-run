export type Lang = 'en' | 'de';

/** Text written by the planners: a plain string, or a bilingual pair for built-in content. */
export type Text = string | { en: string; de: string };

export type Currency = 'EUR' | 'GBP';

export interface Rider {
  id: string;
  name: string;
  color: string;
}

export interface Chapter {
  id: string;
  name: Text;
  color: string;
  base?: Text;
  /** A stay at one base: the trip gets longer or shorter by adding or removing days here */
  stay?: boolean;
}

export type StopKind = 'start' | 'stop' | 'fuel' | 'food' | 'ferry' | 'base' | 'sight';

export interface Stop {
  id: string;
  name: Text;
  lat: number;
  lon: number;
  time?: string;
  kind: StopKind;
  note?: Text;
  /** Links the stop to a quest. Side-quest stops are only routed once the quest is in the plan. */
  questId?: string;
  /** The leg from this stop to the next one is a ferry, not a road. */
  ferryToNext?: boolean;
}

export type Variant = 'A' | 'B';

export interface Day {
  id: string;
  /** Dates are not stored: they follow from Trip.startDate and the order of the days (see lib/plan.ts). */
  chapterId: string;
  /** Days without a variant happen in every plan; A/B days belong to one return option. */
  variant?: Variant;
  title: Text;
  tip?: Text;
  /** Bikes rest: stops are shown, but no road route is drawn. */
  noRiding?: boolean;
  /**
   * Where this night is spent when it has no stay, if the crew chose it: on the ferry, at home or still open.
   * Without it the plan works it out (the day ends at a ferry port, the last day ends at home).
   */
  night?: 'ferry' | 'home' | 'open';
  stops: Stop[];
}

export type QuestKind = 'main' | 'side';

export interface Quest {
  id: string;
  name: Text;
  desc?: Text;
  kind: QuestKind;
  lat: number;
  lon: number;
  /** Suggested day. Whether the quest is really planned follows from a day's stop linking to it (stop.questId). */
  dayId?: string;
  detour?: Text;
  cost?: Text;
  link?: string;
  /** Rider ids of everyone who wants to go there */
  votes: string[];
  /** The crew decided against it; hidden from the ideas */
  skipped?: boolean;
  /** Wikipedia article for the photo and the link, as "en:Title" or "de:Titel" */
  wiki?: string;
  /** What kind of idea it is, for the filters */
  tag?: QuestTag;
}

export type QuestTag = 'fun' | 'ride' | 'food' | 'nature' | 'culture';

export interface PollOption {
  id: string;
  label: Text;
  sub?: Text;
  votes: string[];
}

export interface Poll {
  id: string;
  question: Text;
  note?: Text;
  /** 'variant' polls decide which return option (A/B) the plan shows. */
  kind?: 'variant' | 'normal';
  /** The day the question is about: its date is shown and follows the plan */
  dayId?: string;
  options: PollOption[];
  closed?: boolean;
}

export type BookingType = 'ferry' | 'bed' | 'ticket' | 'other';
export type BookingStatus = 'open' | 'deposit' | 'booked' | 'optional';

export interface Booking {
  id: string;
  type: BookingType;
  title: Text;
  detail?: Text;
  /** Extra timing text, e.g. the sailing time. The date itself comes from dayIds. */
  when?: Text;
  /**
   * The day(s) this booking is for: the date follows the plan. For a bed (a stay) every night it covers: the night
   * after each of these days is spent there. For the rest the day it happens on, one id per way home when they differ.
   */
  dayIds?: string[];
  status: BookingStatus;
  /** Total price (or estimate when estimate is true) */
  price?: number;
  currency: Currency;
  estimate?: boolean;
  ref?: string;
  note?: Text;
  link?: string;
  /** Stays: the rider who booked it */
  bookedBy?: string;
  /** Stays: where it is (directions, the map markers); found with the address search or taken from the booked option */
  lat?: number;
  lon?: number;
  /** Stays: the address picked in the search, as shown */
  address?: string;
  /** Stays: places the crew is choosing between, with votes */
  options?: StayOption[];
}

/** A place the crew could stay at, before one is booked. */
export interface StayOption {
  id: string;
  name: string;
  link?: string;
  /** For the whole group and all nights */
  price?: number;
  currency: Currency;
  note?: string;
  /** Where it is, found with the address search (OpenStreetMap): shown on the stay's map with the ride times */
  lat?: number;
  lon?: number;
  address?: string;
  /** Rider ids */
  votes: string[];
}

export type ExpenseCategory = 'ferry' | 'bed' | 'fuel' | 'food' | 'tickets' | 'other' | 'transfer';

export interface Expense {
  id: string;
  /** ISO date */
  date: string;
  what: string;
  amount: number;
  currency: Currency;
  paidBy: string;
  /** Rider ids sharing this cost. For a transfer: the rider who received the money. */
  split: string[];
  category: ExpenseCategory;
  bookingId?: string;
}

export interface Crossing {
  id: string;
  from: [number, number];
  to: [number, number];
  label: Text;
}

export type PackCat = 'docs' | 'bike' | 'gear' | 'weather' | 'tech' | 'ferry' | 'health' | 'group' | 'camping';

export interface PackItem {
  id: string;
  cat: PackCat;
  name: Text;
  note?: Text;
  /** Group kit: one for the whole crew. Someone says "I bring it" instead of everyone ticking it. */
  group?: boolean;
  bringer?: string;
  /** Riders who have packed it */
  done: string[];
  /** Riders who do not need it */
  skip?: string[];
}

export type ChallengeKind = 'sport' | 'fun' | 'food' | 'ride';

export interface Challenge {
  id: string;
  kind: ChallengeKind;
  name: Text;
  desc: Text;
  points: number;
  /** Where it happens (optional): shown on the day that passes nearby */
  lat?: number;
  lon?: number;
  where?: Text;
  /** Riders who want to try it */
  in: string[];
  /** Riders who did it (counts for the leaderboard) */
  done: string[];
}

export interface Trip {
  version: 6;
  title: string;
  /** ISO date of day 1 (the ferry out) */
  startDate: string;
  /** The crew agreed on the dates (step 1 is done) */
  datesFixed?: boolean;
  /** Riding limit per day in km: longer days get a warning. Unset = 270, 0 = no warnings */
  maxKm?: number;
  /** ISO date of the decision deadline from the notes ("by the 29th"); empty until set */
  deadline?: string;
  gbpToEur: number;
  riders: Rider[];
  chapters: Chapter[];
  days: Day[];
  quests: Quest[];
  polls: Poll[];
  bookings: Booking[];
  expenses: Expense[];
  crossings: Crossing[];
  packing: PackItem[];
  challenges: Challenge[];
  updatedAt: string;
}

export interface RouteResult {
  /** [lon, lat] pairs */
  coords: [number, number][];
  km: number;
  min: number;
  /** true when the router was unreachable and the line is a straight-line estimate */
  approx?: boolean;
}
