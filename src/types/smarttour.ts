export type CityName =
  | 'Lucknow'
  | 'Agra'
  | 'Varanasi'
  | 'Ayodhya'
  | 'Mathura'
  | 'Vrindavan'
  | 'Prayagraj';

export type UserRole = 'Tourist' | 'Event Organizer' | 'Administrator';

export type DestinationCategory =
  | 'Historical Places'
  | 'Religious Places'
  | 'Cultural Tourism'
  | 'Museums'
  | 'Nature and Wildlife'
  | 'Family Tourism';

export interface CityInfo {
  name: CityName;
  tagline: string;
  lat: number;
  lon: number;
  image: string;
  bestSeason: string;
  nearestAirport: string;
  nearestStation: string;
  overview: string;
}

export interface Destination {
  id: string;
  name: string;
  city: CityName;
  category: DestinationCategory;
  shortDesc: string;
  history: string;
  address: string;
  lat: number;
  lon: number;
  image: string;
  timings: string;
  entryFeeNote: string;
  bestTime: string;
  recommendedHours: number;
  nearbyAttractions: string[];
  travelTips: string[];
  referencePopularity: number; // 1-100 indicative editorial popularity index
  dataSource: string;
  verified: boolean;
}

export type EventCategory =
  | 'Festival'
  | 'Cultural Program'
  | 'Religious Event'
  | 'Exhibition'
  | 'Workshop'
  | 'Concert';

export interface TourismEvent {
  id: string;
  title: string;
  city: CityName;
  venue: string;
  category: EventCategory;
  dateLabel: string;
  monthIndex: number;
  priceInr: number;
  capacity: number;
  bookedCount: number;
  description: string;
  organizerName: string;
  status: 'Approved' | 'Pending Review' | 'Rejected';
  dataOrigin: 'Annual Cultural Reference' | 'Organizer Submitted';
  lat: number;
  lon: number;
}

export type PlaceKind = 'Hotel' | 'Restaurant';

export interface PlaceListing {
  id: string;
  name: string;
  kind: PlaceKind;
  city: CityName;
  area: string;
  lat: number;
  lon: number;
  budgetTier: 'Budget' | 'Mid-Range' | 'Premium';
  cuisineOrType: string;
  facilities: string[];
  website: string;
  phone?: string;
  source: string;
  lastUpdated: string;
  verified: boolean;
  isLiveOsm?: boolean;
}

export interface ItineraryDay {
  day: number;
  title: string;
  activities: {
    time: string;
    title: string;
    location: string;
    description: string;
    estimatedCostInr: number;
    lat?: number;
    lon?: number;
  }[];
  mealSuggestion: string;
  staySuggestion: string;
}

export interface TripPlan {
  id: string;
  title: string;
  startCity: string;
  destinationCity: CityName;
  days: number;
  travelers: number;
  budgetInr: number;
  interests: string[];
  transportMode: string;
  foodPreference: string;
  accommodationTier: string;
  createdAt: string;
  summary: string;
  budgetBreakdown: {
    accommodationInr: number;
    foodInr: number;
    localTransportInr: number;
    intercityTransportInr: number;
    entryAndActivitiesInr: number;
    totalEstimatedInr: number;
  };
  itinerary: ItineraryDay[];
  travelTips: string[];
}

export interface BookingRecord {
  id: string;
  orderId: string;
  paymentId: string;
  verificationSignature: string;
  eventId: string;
  eventTitle: string;
  city: CityName;
  venue: string;
  dateLabel: string;
  attendeeName: string;
  attendeeEmail: string;
  quantity: number;
  unitPriceInr: number;
  totalInr: number;
  status: 'Confirmed' | 'Cancelled' | 'Refunded';
  createdAt: string;
  qrPayload: string;
  mode: 'Test Mode (Simulated Razorpay)';
}

export interface RagDocument {
  id: string;
  title: string;
  fileName: string;
  fileType: string;
  contentHash: string;
  chunkCount: number;
  chunkSize: number;
  chunkOverlap: number;
  uploadedAt: string;
  source: 'Built-in UP Tourism Reference' | 'User Uploaded';
  rawText: string;
}

export interface RagChunk {
  id: string;
  docId: string;
  docTitle: string;
  chunkIndex: number;
  text: string;
}

export interface RetrievedChunk extends RagChunk {
  bm25Score: number;
  cosineScore: number;
  rrfScore: number;
}

export interface AgentExecutionStep {
  agent:
    | 'Tourism Agent'
    | 'Trip Planning Agent'
    | 'Event Agent'
    | 'Budget Agent'
    | 'Route Agent'
    | 'Hotel Agent'
    | 'Restaurant Agent'
    | 'RAG Agent'
    | 'Booking Support Agent'
    | 'Validation Agent';
  reason: string;
  toolUsed: string;
  status: 'Completed' | 'Awaiting Confirmation';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  language?: string;
  agentsExecuted?: AgentExecutionStep[];
  citations?: { label: string; title: string; snippet: string }[];
  suggestedFollowUps?: string[];
  pendingAction?: {
    type: 'book_event' | 'cancel_booking';
    eventId?: string;
    eventTitle?: string;
    quantity?: number;
    estimatedInr?: number;
    bookingId?: string;
    reason: string;
    resolved?: boolean;
  };
}

export interface WeatherData {
  city: string;
  fetchedAt: string;
  current: {
    temperatureC: number;
    humidity: number;
    windSpeedKmh: number;
    weatherCode: number;
    condition: string;
    isDay: boolean;
  };
  daily: {
    date: string;
    tempMaxC: number;
    tempMinC: number;
    precipProbPct: number;
    weatherCode: number;
    condition: string;
  }[];
  source: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorRole: UserRole;
  action: string;
  target: string;
  details: string;
}
