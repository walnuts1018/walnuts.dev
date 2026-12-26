import { NextResponse } from "next/server";

type TokenCache = {
  accessToken: string;
  expiresAt: number;
};

let tokenCache: TokenCache | null = null;

async function getAccessToken(): Promise<string> {
  const now = Date.now();
  if (tokenCache && tokenCache.expiresAt > now) {
    return tokenCache.accessToken;
  }

  const tokenUrl =
    process.env.HEALTH_CONNECT_TOKEN_URL ??
    "https://auth.walnuts.dev/oauth/v2/token";
  const clientId = process.env.HEALTH_CONNECT_CLIENT_ID;
  const clientSecret = process.env.HEALTH_CONNECT_CLIENT_SECRET;
  const projectId = process.env.HEALTH_CONNECT_PROJECT_ID;

  if (!clientId || !clientSecret || !projectId) {
    throw new Error("missing health-connect OAuth configuration");
  }

  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString(
    "base64"
  );
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    scope: `openid urn:zitadel:iam:org:project:id:${projectId}:aud urn:zitadel:iam:org:projects:roles`,
  });

  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`token request failed: ${res.status}`);
  }

  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!data.access_token) {
    throw new Error("token response missing access_token");
  }

  const ttlMs = Math.max(((data.expires_in ?? 300) - 60) * 1000, 10_000);
  tokenCache = {
    accessToken: data.access_token,
    expiresAt: now + ttlMs,
  };
  return tokenCache.accessToken;
}

export async function GET() {
  const graphqlUrl =
    process.env.HEALTH_CONNECT_GRAPHQL_URL ??
    "http://health-connect.health-connect.svc.cluster.local:8080/graphql";

  try {
    const token = await getAccessToken();
    const res = await fetch(graphqlUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query:
          "{ heart_rates(limit: 1, order: DESC) { beats_per_minute sample_time_physical_time } }",
      }),
      cache: "no-store",
    });

    if (res.status === 401) {
      tokenCache = null;
    }
    if (!res.ok) {
      return NextResponse.json(
        { error: "upstream unavailable" },
        { status: 503 }
      );
    }

    const payload = (await res.json()) as {
      data?: {
        heart_rates?:
          | {
              beats_per_minute?: string | null;
              sample_time_physical_time?: string | null;
            }[]
          | null;
      };
      errors?: { message?: string }[];
    };

    const latest = payload.data?.heart_rates?.[0];
    const bpm = latest?.beats_per_minute
      ? Number(latest.beats_per_minute)
      : NaN;
    if (
      payload.errors?.length ||
      !Number.isFinite(bpm) ||
      !latest?.sample_time_physical_time
    ) {
      return NextResponse.json(
        { error: "no heart rate data" },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        heart: Math.round(bpm),
        time: latest.sample_time_physical_time,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { error: "upstream unavailable" },
      { status: 503 }
    );
  }
}
