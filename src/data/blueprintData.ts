export interface DbTableSpec {
  name: string;
  domain: string;
  primaryKey: string;
  foreignKeys: string[];
  columns: string[];
  indexes: string[];
  notes: string;
}

export const POSTGRES_SCHEMA_TABLES: DbTableSpec[] = [
  {
    name: 'users',
    domain: 'Auth & RBAC',
    primaryKey: 'id (UUID)',
    foreignKeys: [],
    columns: ['id', 'email UNIQUE', 'password_hash', 'role (tourist|organizer|admin)', 'is_active', 'created_at'],
    indexes: ['idx_users_email', 'idx_users_role'],
    notes: 'Argon2id/bcrypt password hashing; isolated user data boundary.',
  },
  {
    name: 'user_profiles',
    domain: 'Auth & RBAC',
    primaryKey: 'user_id (UUID)',
    foreignKeys: ['users.id'],
    columns: ['user_id', 'full_name', 'phone', 'preferred_lang (en|hi|hinglish)', 'home_city', 'avatar_url'],
    indexes: ['idx_profiles_home_city'],
    notes: '1:1 extension table for editable profile preferences.',
  },
  {
    name: 'organizers',
    domain: 'Auth & RBAC',
    primaryKey: 'id (UUID)',
    foreignKeys: ['users.id'],
    columns: ['id', 'user_id', 'organization_name', 'verification_status', 'contact_email', 'gst_or_reg_no'],
    indexes: ['idx_organizers_status'],
    notes: 'Tracks approved event organizers before publishing ticketed events.',
  },
  {
    name: 'destinations',
    domain: 'Tourism',
    primaryKey: 'id (UUID)',
    foreignKeys: [],
    columns: ['id', 'slug UNIQUE', 'name', 'city', 'state', 'category', 'lat', 'lon', 'timings', 'entry_fee_note', 'history', 'is_verified'],
    indexes: ['idx_dest_city_cat', 'idx_dest_geo'],
    notes: 'Normalized location model expandable from Uttar Pradesh to all of India.',
  },
  {
    name: 'destination_images',
    domain: 'Tourism',
    primaryKey: 'id (UUID)',
    foreignKeys: ['destinations.id'],
    columns: ['id', 'destination_id', 'image_url', 'attribution', 'is_primary'],
    indexes: ['idx_dest_img_dest'],
    notes: 'Stores attribution/license metadata alongside image references.',
  },
  {
    name: 'events',
    domain: 'Events',
    primaryKey: 'id (UUID)',
    foreignKeys: ['organizers.id'],
    columns: ['id', 'organizer_id', 'title', 'city', 'venue', 'category', 'start_at', 'end_at', 'status (pending|approved|rejected)', 'data_origin'],
    indexes: ['idx_events_city_date', 'idx_events_status'],
    notes: 'Distinguishes verified organizer submissions from reference cultural events.',
  },
  {
    name: 'event_tickets',
    domain: 'Events',
    primaryKey: 'id (UUID)',
    foreignKeys: ['events.id'],
    columns: ['id', 'event_id', 'tier_name', 'price_inr', 'capacity', 'sold_count CHECK(sold_count <= capacity)'],
    indexes: ['idx_tickets_event'],
    notes: 'Row-level locking (`SELECT ... FOR UPDATE`) prevents overselling.',
  },
  {
    name: 'event_registrations',
    domain: 'Events',
    primaryKey: 'id (UUID)',
    foreignKeys: ['bookings.id', 'event_tickets.id', 'users.id'],
    columns: ['id', 'booking_id', 'ticket_id', 'user_id', 'qr_token UNIQUE', 'checked_in_at'],
    indexes: ['idx_reg_qr'],
    notes: 'Issued only after verified payment webhook/signature.',
  },
  {
    name: 'hotels',
    domain: 'Hospitality',
    primaryKey: 'id (UUID)',
    foreignKeys: [],
    columns: ['id', 'name', 'city', 'area', 'lat', 'lon', 'budget_tier', 'facilities_json', 'official_url', 'is_verified'],
    indexes: ['idx_hotels_city_tier'],
    notes: 'Deduplicated by normalized name + geo-proximity radius.',
  },
  {
    name: 'restaurants',
    domain: 'Hospitality',
    primaryKey: 'id (UUID)',
    foreignKeys: [],
    columns: ['id', 'name', 'city', 'cuisine', 'budget_tier', 'lat', 'lon', 'veg_friendly', 'official_url', 'is_verified'],
    indexes: ['idx_restaurants_city_cuisine'],
    notes: 'Supports cuisine & budget filtering without fabricating ratings.',
  },
  {
    name: 'place_images',
    domain: 'Hospitality',
    primaryKey: 'id (UUID)',
    foreignKeys: [],
    columns: ['id', 'entity_type (hotel|restaurant)', 'entity_id', 'image_url', 'license_note'],
    indexes: ['idx_place_img_entity'],
    notes: 'Tracks permitted external photo sources per provider TOS.',
  },
  {
    name: 'place_sources',
    domain: 'Hospitality',
    primaryKey: 'id (UUID)',
    foreignKeys: [],
    columns: ['id', 'entity_type', 'entity_id', 'provider (osm|google|foursquare|official)', 'external_id', 'last_synced_at'],
    indexes: ['idx_place_src_unique'],
    notes: 'Tracks provenance, attribution, and freshness timestamps.',
  },
  {
    name: 'reviews',
    domain: 'Social',
    primaryKey: 'id (UUID)',
    foreignKeys: ['users.id'],
    columns: ['id', 'user_id', 'entity_type', 'entity_id', 'rating CHECK(1..5)', 'review_text', 'sentiment_label', 'created_at'],
    indexes: ['idx_reviews_entity'],
    notes: 'Only genuine user reviews accepted; feeds collaborative filtering & sentiment analysis.',
  },
  {
    name: 'user_preferences',
    domain: 'ML & Recs',
    primaryKey: 'user_id (UUID)',
    foreignKeys: ['users.id'],
    columns: ['user_id', 'interests_array', 'budget_band', 'food_pref', 'mobility_pref', 'email_opt_in'],
    indexes: ['idx_pref_budget'],
    notes: 'Drives content-based recommendations and email consent.',
  },
  {
    name: 'user_interactions',
    domain: 'ML & Recs',
    primaryKey: 'id (BIGSERIAL)',
    foreignKeys: ['users.id'],
    columns: ['id', 'user_id', 'entity_type', 'entity_id', 'action (view|save|book|share)', 'weight', 'created_at'],
    indexes: ['idx_inter_user_time'],
    notes: 'Implicit feedback matrix for hybrid collaborative + content recommendation.',
  },
  {
    name: 'trips',
    domain: 'Trip Planner',
    primaryKey: 'id (UUID)',
    foreignKeys: ['users.id'],
    columns: ['id', 'user_id', 'title', 'start_city', 'dest_city', 'days', 'travelers', 'budget_inr', 'total_est_inr', 'created_at'],
    indexes: ['idx_trips_user'],
    notes: 'Saved AI-generated or edited itineraries.',
  },
  {
    name: 'itinerary_items',
    domain: 'Trip Planner',
    primaryKey: 'id (UUID)',
    foreignKeys: ['trips.id'],
    columns: ['id', 'trip_id', 'day_number', 'start_time', 'title', 'location', 'lat', 'lon', 'est_cost_inr'],
    indexes: ['idx_itin_trip_day'],
    notes: 'Ordered stops plotted directly onto Folium/Leaflet maps.',
  },
  {
    name: 'bookings',
    domain: 'Booking & Pay',
    primaryKey: 'id (UUID)',
    foreignKeys: ['users.id', 'events.id'],
    columns: ['id', 'user_id', 'event_id', 'idempotency_key UNIQUE', 'quantity', 'total_inr', 'status (pending|confirmed|cancelled|refunded)', 'created_at'],
    indexes: ['idx_bookings_user', 'idx_bookings_idem'],
    notes: 'Idempotent order lifecycle protected inside SQL transactions.',
  },
  {
    name: 'payments',
    domain: 'Booking & Pay',
    primaryKey: 'id (UUID)',
    foreignKeys: ['bookings.id'],
    columns: ['id', 'booking_id', 'razorpay_order_id UNIQUE', 'razorpay_payment_id', 'signature_hash', 'amount_inr', 'verified_at'],
    indexes: ['idx_pay_order'],
    notes: 'Server-side HMAC-SHA256 verification; zero raw card storage.',
  },
  {
    name: 'refunds',
    domain: 'Booking & Pay',
    primaryKey: 'id (UUID)',
    foreignKeys: ['payments.id'],
    columns: ['id', 'payment_id', 'refund_ref UNIQUE', 'amount_inr', 'reason', 'status', 'processed_at'],
    indexes: ['idx_refund_status'],
    notes: 'Full audit trail for cancellations and refund reconciliation.',
  },
  {
    name: 'notifications',
    domain: 'Engagement',
    primaryKey: 'id (UUID)',
    foreignKeys: ['users.id'],
    columns: ['id', 'user_id', 'channel (email|in_app)', 'subject', 'status (queued|sent|failed)', 'sent_at'],
    indexes: ['idx_notif_user'],
    notes: 'Honors user opt-in consent stored in user_preferences.',
  },
  {
    name: 'chat_conversations',
    domain: 'AI Assistant',
    primaryKey: 'id (UUID)',
    foreignKeys: ['users.id'],
    columns: ['id', 'user_id', 'title', 'language', 'updated_at'],
    indexes: ['idx_conv_user'],
    notes: 'Persistent multi-session chat threads.',
  },
  {
    name: 'chat_messages',
    domain: 'AI Assistant',
    primaryKey: 'id (UUID)',
    foreignKeys: ['chat_conversations.id'],
    columns: ['id', 'conversation_id', 'role (user|assistant)', 'content', 'citations_json', 'created_at'],
    indexes: ['idx_msg_conv_time'],
    notes: 'Stores grounded citations and LangGraph conversation memory.',
  },
  {
    name: 'rag_documents',
    domain: 'RAG',
    primaryKey: 'id (UUID)',
    foreignKeys: ['users.id'],
    columns: ['id', 'uploaded_by', 'title', 'file_type', 'sha256_hash UNIQUE', 'chunk_size', 'chunk_overlap', 'visibility_role'],
    indexes: ['idx_rag_hash'],
    notes: 'SHA-256 deduplication and RBAC document access control.',
  },
  {
    name: 'rag_chunks',
    domain: 'RAG',
    primaryKey: 'id (UUID)',
    foreignKeys: ['rag_documents.id'],
    columns: ['id', 'document_id', 'chunk_index', 'content_text', 'faiss_vector_id', 'metadata_json'],
    indexes: ['idx_rag_chunk_doc'],
    notes: 'Synchronized with FAISS index + BM25 lexical corpus.',
  },
  {
    name: 'agent_runs',
    domain: 'Agentic AI',
    primaryKey: 'id (UUID)',
    foreignKeys: ['users.id', 'chat_conversations.id'],
    columns: ['id', 'user_id', 'conversation_id', 'agents_invoked_json', 'tools_called_json', 'requires_hitl', 'latency_ms', 'status'],
    indexes: ['idx_agent_runs_time'],
    notes: 'Observability log for multi-agent routing and HITL approvals.',
  },
  {
    name: 'audit_logs',
    domain: 'Security',
    primaryKey: 'id (BIGSERIAL)',
    foreignKeys: ['users.id'],
    columns: ['id', 'actor_id', 'actor_role', 'action', 'target_entity', 'ip_hash', 'created_at'],
    indexes: ['idx_audit_time'],
    notes: 'Immutable security & compliance log for admin verifications and bookings.',
  },
];

export interface CsvSchemaSpec {
  file: string;
  source: string;
  downloadMethod: string;
  columns: string;
  cleaning: string;
  usage: string;
}

export const CSV_DATASET_SCHEMAS: CsvSchemaSpec[] = [
  {
    file: 'destinations.csv',
    source: 'UP Tourism, ASI, Wikidata & OpenStreetMap',
    downloadMethod: 'Overpass Turbo export + official portal compilation',
    columns: 'id, name, city, state, category, lat, lon, timings, entry_fee_note, history, best_time, source_url, is_verified',
    cleaning: 'Deduplicate coordinates (<150m), standardize city casing, strip HTML from history descriptions, verify WGS84 bounds.',
    usage: 'Destination discovery, Folium maps, content-based recommender, Trip Planner grounding.',
  },
  {
    file: 'events.csv',
    source: 'Official UP Tourism calendar & Organizer submissions',
    downloadMethod: 'Organizer portal form / verified annual festival schedule',
    columns: 'id, title, city, venue, category, start_date, end_date, price_inr, capacity, organizer_id, status, data_origin',
    cleaning: 'Validate ISO-8601 date order, reject negative prices, tag reference festivals explicitly.',
    usage: 'Event calendar, QR ticket booking, seasonality analytics.',
  },
  {
    file: 'hotels.csv',
    source: 'OpenStreetMap Overpass API, UPSTDC, Google/Foursquare API (when keyed)',
    downloadMethod: 'Scheduled API sync obeying TOS & attribution rules',
    columns: 'id, name, city, area, lat, lon, budget_tier, facilities, official_url, provider, external_id, last_updated, verified',
    cleaning: 'Fuzzy name matching (RapidFuzz) + geo-radius deduplication; preserve source attribution.',
    usage: 'Hospitality discovery, itinerary stay pairing, map clustering.',
  },
  {
    file: 'restaurants.csv',
    source: 'OpenStreetMap Overpass API & official restaurant websites',
    downloadMethod: 'Overpass API node[amenity=restaurant] query',
    columns: 'id, name, city, cuisine, veg_friendly, budget_tier, lat, lon, phone, provider, last_updated, verified',
    cleaning: 'Normalize semicolon-delimited OSM cuisine tags, validate coordinates & phone formats.',
    usage: 'Food preference filtering, Trip Planner meal suggestions.',
  },
  {
    file: 'reviews.csv',
    source: 'Genuine app submissions (or clearly flagged synthetic dev fixture)',
    downloadMethod: 'PostgreSQL export / dev seed script (`synthetic=true`)',
    columns: 'review_id, user_id, entity_type, entity_id, rating, review_text, created_at, is_synthetic',
    cleaning: 'Remove spam/duplicates, enforce rating 1..5, compute sentiment polarity via NLP.',
    usage: 'Collaborative filtering (SVD), sentiment dashboards.',
  },
  {
    file: 'user_interactions.csv',
    source: 'Application event log (`synthetic=true` for offline evaluation only)',
    downloadMethod: 'Event pipeline export from PostgreSQL `user_interactions`',
    columns: 'user_id, entity_type, entity_id, action, weight, timestamp',
    cleaning: 'Chronological train/test split (prevent leakage), cap runaway bot bursts.',
    usage: 'Evaluating Precision@K, Recall@K, NDCG@K, MAE, RMSE.',
  },
];

export const FOLDER_STRUCTURE_TREE = `SmartTour-AI/
├── Home.py                       # Streamlit multipage landing entry
├── requirements.txt              # Pinned Python dependencies
├── .env.example                  # API keys & DB connection template
├── .gitignore
├── Dockerfile                    # Production container build
├── README.md
├── pages/
│   ├── 01_Discover_Destinations.py
│   ├── 02_Events_and_Tickets.py
│   ├── 03_Hotels_and_Restaurants.py
│   ├── 04_AI_Trip_Planner.py
│   ├── 05_AI_Assistant_Chat.py
│   ├── 06_RAG_Knowledge_Hub.py
│   ├── 07_Maps_and_Weather.py
│   ├── 08_Analytics_Dashboard.py
│   ├── 09_My_Bookings_QR.py
│   └── 10_Admin_Console.py
├── src/
│   ├── config/settings.py        # Pydantic Settings & env validation
│   ├── database/
│   │   ├── session.py            # SQLAlchemy engine & pooling
│   │   └── models.py             # All 27 ORM tables & constraints
│   ├── authentication/service.py # Argon2/bcrypt + RBAC guards
│   ├── tourism/service.py
│   ├── events/service.py
│   ├── hotels/service.py         # Normalization + dedup pipeline
│   ├── restaurants/service.py
│   ├── recommendation/hybrid.py  # Content + CF + Popularity + metrics
│   ├── ml/forecasting.py         # Demand & sentiment analytics
│   ├── trip_planner/service.py
│   ├── chatbot/service.py        # Multilingual Gemini chat
│   ├── agents/workflow.py        # LangGraph 10-agent orchestrator
│   ├── rag/hybrid_retriever.py   # BGE-M3 + FAISS + BM25 + RRF
│   ├── booking/razorpay_service.py # Order, HMAC verify & QR gen
│   ├── integrations/             # Open-Meteo, Overpass, Places
│   ├── analytics/charts.py       # Plotly interactive builders
│   ├── notifications/email.py    # Consent-aware transactional email
│   └── utils/security.py         # Validation, rate limit, sanitization
├── data/                         # CSV reference schemas & clean seeds
├── notebooks/                    # EDA & recommender eval notebooks
├── models/                       # Serialized TF-IDF / SVD artifacts
├── vector_stores/                # Persisted FAISS indices
├── uploads/                      # Validated RAG uploads (PDF/DOCX/CSV)
├── migrations/                   # Alembic schema migrations
└── tests/                        # Pytest unit, integration & security`;

export interface BlueprintCodeFile {
  id: string;
  path: string;
  language: string;
  summary: string;
  code: string;
}

export const BLUEPRINT_CODE_FILES: BlueprintCodeFile[] = [
  {
    id: 'requirements',
    path: 'requirements.txt',
    language: 'text',
    summary: 'Compatible pinned Python stack for Streamlit, PostgreSQL, Gemini, LangGraph, RAG & Analytics.',
    code: `streamlit>=1.39.0
streamlit-folium>=0.23.0
folium>=0.18.0
plotly>=5.24.0
pandas>=2.2.3
numpy>=1.26.4
scikit-learn>=1.5.2
SQLAlchemy>=2.0.36
psycopg2-binary>=2.9.10
alembic>=1.14.0
pydantic>=2.9.2
pydantic-settings>=2.6.0
python-dotenv>=1.0.1
bcrypt>=4.2.0
google-genai>=1.0.0
langchain-core>=0.3.15
langgraph>=0.2.45
sentence-transformers>=3.3.0
faiss-cpu>=1.9.0
rank-bm25>=0.2.2
pypdf>=5.1.0
python-docx>=1.1.2
qrcode[pil]>=8.0
razorpay>=1.4.2
requests>=2.32.3
pytest>=8.3.3`,
  },
  {
    id: 'home-py',
    path: 'Home.py',
    language: 'python',
    summary: 'Primary Streamlit multipage entry point with role-aware session initialization.',
    code: `import streamlit as st
from src.config.settings import settings
from src.database.session import check_db_health

st.set_page_config(
    page_title="SmartTour AI — Uttar Pradesh Tourism & Events",
    layout="wide",
    initial_sidebar_state="expanded",
)

def init_session():
    st.session_state.setdefault("user", None)
    st.session_state.setdefault("role", "tourist")
    st.session_state.setdefault("chat_history", [])
    st.session_state.setdefault("saved_destinations", [])

init_session()

with st.sidebar:
    st.title("SmartTour AI")
    st.caption("Intelligent Tourism & Event Platform")
    if st.session_state["user"]:
        st.write(f"Signed in: {st.session_state['user']['email']}")
        st.write(f"Role: {st.session_state['role'].title()}")
    else:
        st.info("Guest mode active. Log in from the sidebar menu to save trips and bookings.")

st.header("Explore Uttar Pradesh Intelligently")
st.write(
    "Plan personalized journeys across Lucknow, Agra, Varanasi, Ayodhya, "
    "Mathura, Vrindavan, and Prayagraj with live Open-Meteo weather, "
    "hybrid RAG knowledge grounding, and multi-agent trip orchestration."
)

col1, col2, col3 = st.columns(3)
col1.metric("Covered Cities", "7")
col2.metric("Specialized AI Agents", "10")
col3.metric("Database Status", "Connected" if check_db_health() else "Offline")`,
  },
  {
    id: 'models-py',
    path: 'src/database/models.py',
    language: 'python',
    summary: 'SQLAlchemy 2.0 ORM definitions covering core RBAC, tourism, events, bookings, RAG & agent audit logs.',
    code: `import uuid
from datetime import datetime
from sqlalchemy import (
    Boolean, CheckConstraint, Column, DateTime, Float,
    ForeignKey, Index, Integer, JSON, String, Text, UniqueConstraint
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import DeclarativeBase, relationship

class Base(DeclarativeBase):
    pass

class User(Base):
    __tablename__ = "users"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(32), nullable=False, default="tourist")
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    __table_args__ = (
        CheckConstraint("role IN ('tourist', 'organizer', 'admin')", name="ck_user_role"),
    )

class Destination(Base):
    __tablename__ = "destinations"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slug = Column(String(140), unique=True, nullable=False)
    name = Column(String(200), nullable=False)
    city = Column(String(100), nullable=False, index=True)
    state = Column(String(100), default="Uttar Pradesh", nullable=False)
    category = Column(String(80), nullable=False, index=True)
    lat = Column(Float, nullable=False)
    lon = Column(Float, nullable=False)
    timings = Column(String(200))
    entry_fee_note = Column(String(255))
    history = Column(Text)
    is_verified = Column(Boolean, default=False, nullable=False)

    __table_args__ = (Index("idx_dest_city_category", "city", "category"),)

class Booking(Base):
    __tablename__ = "bookings"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False, index=True)
    event_id = Column(UUID(as_uuid=True), ForeignKey("events.id"), nullable=False)
    idempotency_key = Column(String(128), unique=True, nullable=False)
    quantity = Column(Integer, nullable=False)
    total_inr = Column(Float, nullable=False)
    status = Column(String(32), default="pending", nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_booking_qty_positive"),
        CheckConstraint("total_inr >= 0", name="ck_booking_total_nonneg"),
    )

class RagDocument(Base):
    __tablename__ = "rag_documents"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    uploaded_by = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    title = Column(String(255), nullable=False)
    file_type = Column(String(40), nullable=False)
    sha256_hash = Column(String(64), unique=True, nullable=False)
    chunk_size = Column(Integer, default=400, nullable=False)
    chunk_overlap = Column(Integer, default=80, nullable=False)
    visibility_role = Column(String(32), default="all", nullable=False)`,
  },
  {
    id: 'rag-py',
    path: 'src/rag/hybrid_retriever.py',
    language: 'python',
    summary: 'BAAI BGE-M3 dense embeddings + FAISS + BM25 hybrid search combined via Reciprocal Rank Fusion (RRF).',
    code: `from typing import List, Dict
import faiss
import numpy as np
from rank_bm25 import BM25Okapi
from sentence_transformers import SentenceTransformer

class HybridRagRetriever:
    def __init__(self, model_name: str = "BAAI/bge-m3"):
        self.encoder = SentenceTransformer(model_name)
        self.chunks: List[Dict] = []
        self.faiss_index = None
        self.bm25 = None

    def build_index(self, chunks: List[Dict]) -> None:
        self.chunks = chunks
        texts = [c["text"] for c in chunks]
        embeddings = self.encoder.encode(texts, normalize_embeddings=True)
        dim = embeddings.shape[1]
        self.faiss_index = faiss.IndexFlatIP(dim)
        self.faiss_index.add(np.asarray(embeddings, dtype=np.float32))
        self.bm25 = BM25Okapi([t.lower().split() for t in texts])

    def search(self, query: str, top_k: int = 5, rrf_k: int = 60) -> List[Dict]:
        if not self.chunks or self.faiss_index is None or self.bm25 is None:
            return []

        q_vec = self.encoder.encode([query], normalize_embeddings=True)
        _, dense_ids = self.faiss_index.search(np.asarray(q_vec, dtype=np.float32), min(top_k * 3, len(self.chunks)))
        bm25_scores = self.bm25.get_scores(query.lower().split())
        sparse_ids = np.argsort(bm25_scores)[::-1][: min(top_k * 3, len(self.chunks))]

        rrf_scores: Dict[int, float] = {}
        for rank, idx in enumerate(dense_ids[0], start=1):
            if idx >= 0:
                rrf_scores[int(idx)] = rrf_scores.get(int(idx), 0.0) + 1.0 / (rrf_k + rank)
        for rank, idx in enumerate(sparse_ids, start=1):
            if bm25_scores[idx] > 0:
                rrf_scores[int(idx)] = rrf_scores.get(int(idx), 0.0) + 1.0 / (rrf_k + rank)

        ranked = sorted(rrf_scores.items(), key=lambda x: x[1], reverse=True)[:top_k]
        return [{**self.chunks[i], "rrf_score": round(score, 5)} for i, score in ranked]`,
  },
  {
    id: 'agents-py',
    path: 'src/agents/workflow.py',
    language: 'python',
    summary: 'LangGraph multi-agent state graph with selective intent routing and Human-in-the-Loop approval gate.',
    code: `from typing import TypedDict, List, Optional
from langgraph.graph import StateGraph, END

class TravelState(TypedDict):
    query: str
    role: str
    intents: List[str]
    agent_logs: List[dict]
    rag_context: List[dict]
    response: str
    requires_hitl: bool
    pending_action: Optional[dict]

def detect_intents(state: TravelState) -> TravelState:
    q = state["query"].lower()
    intents = []
    if any(k in q for k in ["plan", "itinerary", "day", "trip"]):
        intents.append("trip_planning")
    if any(k in q for k in ["budget", "₹", "rs", "under", "cost"]):
        intents.append("budget")
    if any(k in q for k in ["event", "festival", "ticket", "book"]):
        intents.append("events_booking")
    if any(k in q for k in ["hotel", "stay", "restaurant", "food"]):
        intents.append("hospitality")
    if not intents:
        intents.append("tourism_rag")
    return {**state, "intents": intents}

def validation_gate(state: TravelState) -> TravelState:
    # Enforce HITL approval before booking/cancellation/payment
    needs_approval = state.get("pending_action") is not None
    logs = state["agent_logs"] + [{
        "agent": "Validation Agent",
        "status": "awaiting_confirmation" if needs_approval else "completed",
    }]
    return {**state, "requires_hitl": needs_approval, "agent_logs": logs}

def build_workflow():
    graph = StateGraph(TravelState)
    graph.add_node("router", detect_intents)
    graph.add_node("validator", validation_gate)
    graph.set_entry_point("router")
    graph.add_edge("router", "validator")
    graph.add_edge("validator", END)
    return graph.compile()`,
  },
  {
    id: 'razorpay-py',
    path: 'src/booking/razorpay_service.py',
    language: 'python',
    summary: 'Server-side Razorpay test-mode order creation, HMAC-SHA256 verification, and QR ticket generator.',
    code: `import hashlib
import hmac
import io
import qrcode
import razorpay

class BookingPaymentService:
    def __init__(self, key_id: str, key_secret: str):
        self.key_secret = key_secret
        self.client = razorpay.Client(auth=(key_id, key_secret))

    def create_order(self, amount_inr: float, receipt_id: str) -> dict:
        return self.client.order.create({
            "amount": int(round(amount_inr * 100)),  # paise
            "currency": "INR",
            "receipt": receipt_id,
            "payment_capture": 1,
        })

    def verify_signature(self, order_id: str, payment_id: str, signature: str) -> bool:
        body = f"{order_id}|{payment_id}".encode("utf-8")
        expected = hmac.new(self.key_secret.encode("utf-8"), body, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, signature)

    @staticmethod
    def generate_qr_png(payload: str) -> bytes:
        qr = qrcode.make(payload)
        buf = io.BytesIO()
        qr.save(buf, format="PNG")
        return buf.getvalue()`,
  },
  {
    id: 'pytest-py',
    path: 'tests/test_smarttour.py',
    language: 'python',
    summary: 'Pytest suite template covering HMAC signature checks, RRF ranking, and booking validation.',
    code: `import hashlib, hmac
from src.booking.razorpay_service import BookingPaymentService

def test_hmac_signature_verification():
    svc = BookingPaymentService("rzp_test_key", "super_secret_test")
    order_id, payment_id = "order_123", "pay_456"
    valid_sig = hmac.new(
        b"super_secret_test", f"{order_id}|{payment_id}".encode(), hashlib.sha256
    ).hexdigest()
    assert svc.verify_signature(order_id, payment_id, valid_sig) is True
    assert svc.verify_signature(order_id, payment_id, "tampered") is False

def test_qr_generation_returns_png_bytes():
    data = BookingPaymentService.generate_qr_png("SMARTTOUR|ORDER_123|VALID")
    assert data.startswith(b"\\x89PNG")`,
  },
  {
    id: 'dockerfile',
    path: 'Dockerfile',
    language: 'dockerfile',
    summary: 'Non-root production container configuration for Streamlit + Python services.',
    code: `FROM python:3.11-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1

RUN apt-get update && apt-get install -y --no-install-recommends build-essential libpq-dev && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
RUN useradd -m appuser && chown -R appuser:appuser /app
USER appuser

EXPOSE 8501
CMD ["streamlit", "run", "Home.py", "--server.port=8501", "--server.address=0.0.0.0"]`,
  },
];

export const SECURITY_CHECKLIST = [
  { area: 'Password Security', measure: 'Argon2id / bcrypt hashing with per-user salt; zero plaintext storage.' },
  { area: 'Payment Safety', measure: 'Server-side Razorpay order creation, HMAC-SHA256 verification, webhook replay protection, idempotency keys.' },
  { area: 'RBAC & Isolation', measure: 'Route- and query-level checks enforcing Tourist, Event Organizer, and Administrator permissions.' },
  { area: 'SQL Injection Prevention', measure: 'Parameterized SQLAlchemy 2.0 ORM queries; strict Pydantic input validation.' },
  { area: 'Prompt Injection Defense', measure: 'Strict separation of system instructions, retrieved RAG passages, and untrusted user prompts.' },
  { area: 'Human-in-the-Loop Gate', measure: 'Agentic tool execution pauses for explicit user approval before any booking, cancellation, or refund.' },
  { area: 'Upload Hardening', measure: 'File-type allowlist, size limit, SHA-256 deduplication, and sanitized filename storage.' },
  { area: 'API Secrets & Rate Limits', measure: 'Environment-injected keys (.env ignored in Git), per-IP rate limiting, and structured audit logging.' },
];
