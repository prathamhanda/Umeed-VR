import os
from dotenv import load_dotenv
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import declarative_base

load_dotenv()

_BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATABASE_URL = os.getenv("DATABASE_URL")
connect_args = {}

if not DATABASE_URL:
    _local_db_path = os.path.join(_BASE_DIR, "umeed_local.db").replace("\\", "/")
    DATABASE_URL = f"sqlite+aiosqlite:///{_local_db_path}"
    connect_args["check_same_thread"] = False
elif DATABASE_URL.startswith("sqlite"):
    connect_args["check_same_thread"] = False
elif DATABASE_URL:
    if DATABASE_URL.startswith("postgres://"):
        DATABASE_URL = DATABASE_URL.replace("postgres://", "postgresql+asyncpg://", 1)
    elif DATABASE_URL.startswith("postgresql://"):
        DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+asyncpg://", 1)
        
    if "sslmode=require" in DATABASE_URL or "sslmode=verify-full" in DATABASE_URL:
        connect_args["ssl"] = "require"
        
    from urllib.parse import urlparse, urlunparse, parse_qsl, urlencode
    parsed = urlparse(DATABASE_URL)
    query_params = parse_qsl(parsed.query)
    
    # Filter out libpq parameters not supported by asyncpg
    unsupported_params = {"sslmode", "channel_binding", "gssencmode", "target_session_attrs"}
    filtered_params = [(k, v) for k, v in query_params if k not in unsupported_params]
    
    new_query = urlencode(filtered_params)
    parsed = parsed._replace(query=new_query)
    DATABASE_URL = urlunparse(parsed)

REDIS_HOST = os.getenv("REDIS_HOST") or None
REDIS_PORT = int(os.getenv("REDIS_PORT") or 6379)
REDIS_PASSWORD = os.getenv("REDIS_PASSWORD") or None
REDIS_SSL = os.getenv("REDIS_SSL")

KIE_API_KEY = os.getenv("KIE_API_KEY")
KIE_API_BASE_URL = os.getenv("KIE_API_BASE_URL", "https://api.kie.ai")
KIE_CALLBACK_URL = os.getenv("KIE_CALLBACK_URL")

engine = (
    create_async_engine(
        DATABASE_URL,
        echo=False,
        pool_pre_ping=True,
        pool_recycle=300,
        connect_args=connect_args,
    )
    if DATABASE_URL
    else None
)
async_session = (
    async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    if engine is not None
    else None
)

Base = declarative_base()

async def init_db():
    if engine is None:
        return
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

async def get_db():
    if async_session is None:
        raise RuntimeError("DATABASE_URL is not configured")
    async with async_session() as session:
        yield session

