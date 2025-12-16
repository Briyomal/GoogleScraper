// app/api/search/route.ts
import { NextResponse } from 'next/server';

interface Place {
  place_id: string;
  name: string;
  geometry?: {
    location: {
      lat: number;
      lng: number;
    };
  };
  vicinity?: string;
  rating?: number;
  user_ratings_total?: number;
}

interface PlaceDetails {
  result?: {
    name?: string;
    formatted_phone_number?: string;
    formatted_address?: string;
    website?: string;
    rating?: number;
    user_ratings_total?: number;
    opening_hours?: {
      open_now: boolean;
    };
    permanently_closed?: boolean;
  };
}

interface NearbySearchResponse {
  results?: Place[];
  next_page_token?: string;
  status: string;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const city = searchParams.get('city') || '';
  const type = searchParams.get('type') || '';
  const radiusKm = searchParams.get('radiusKm') || '5';

  return await handleSearch(city, type, radiusKm);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { city = '', type = '', radiusKm = '5' } = body;
    console.log('Received search request:', { city, type, radiusKm });

    return await handleSearch(city, type, radiusKm);
  } catch (error) {
    console.error('Error parsing request body:', error);
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}

async function handleSearch(city: string, type: string, radiusKm: string) {
  try {
    console.log('Starting search with params:', { city, type, radiusKm });
    
    const API_KEY = process.env.GOOGLE_API_KEY;
    if (!API_KEY) {
      console.error('Missing GOOGLE_API_KEY');
      return NextResponse.json({ error: "Missing GOOGLE_API_KEY" }, { status: 500 });
    }

    if (!city) {
      console.log('City is required but missing');
      return NextResponse.json({ error: "city is required" }, { status: 400 });
    }

    // 1) Geocode city -> lat/lng
    console.log('Geocoding city:', city);
    const geocodeUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(city)}&key=${API_KEY}`;
    const geoResp = await fetch(geocodeUrl);
    
    if (!geoResp.ok) {
      console.error('Geocoding failed with status:', geoResp.status);
      return NextResponse.json({ error: "Geocoding failed", status: geoResp.status }, { status: 500 });
    }
    
    const geoJson = await geoResp.json();
    console.log('Geocoding response:', geoJson);
    
    if (!geoJson.results || geoJson.results.length === 0) {
      console.log('City not found in geocoding results');
      return NextResponse.json({ error: "City not found" }, { status: 404 });
    }
    const { lat, lng } = geoJson.results[0].geometry.location;
    console.log('Geocoded coordinates:', { lat, lng });

    // 2) Nearby search (radius in meters)
    const radiusMeters = Math.min(Math.max(Number(radiusKm) * 1000, 100), 50000); // enforce 100m..50km
    console.log('Searching nearby places with radius:', radiusMeters);
    // Use 'keyword' so users can type "salon", "restaurant", "garage"
    const nearbyUrl = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lng}&radius=${radiusMeters}&keyword=${encodeURIComponent(type)}&key=${API_KEY}`;
    const nearbyResp = await fetch(nearbyUrl);
    
    if (!nearbyResp.ok) {
      console.error('Nearby search failed with status:', nearbyResp.status);
      return NextResponse.json({ error: "Nearby search failed", status: nearbyResp.status }, { status: 500 });
    }
    
    const nearbyJson: NearbySearchResponse = await nearbyResp.json();
    console.log('Nearby search response:', nearbyJson);

    if (!nearbyJson.results) {
      console.log('No results in nearby search');
      return NextResponse.json({ error: "Places search failed", detail: nearbyJson }, { status: 500 });
    }

    // Limit how many places we detail (avoid heavy billing)
    const MAX_PLACES = 30; // Increase limit to get more results for pagination
    const places = nearbyJson.results.slice(0, MAX_PLACES);
    console.log('Found places:', places.length);

    // 3) For each place, fetch Place Details (fields: minimise)
    const detailFields = [
      "name",
      "rating",
      "user_ratings_total",
      "formatted_address",
      "formatted_phone_number",
      "website",
      "opening_hours",
      "permanently_closed"
    ].join(",");

    // Process places in smaller batches to avoid rate limiting
    const batchSize = 5;
    const detailedPlaces = [];
    
    for (let i = 0; i < places.length; i += batchSize) {
      const batch = places.slice(i, i + batchSize);
      const batchPromises = batch.map(async (p: Place) => {
        console.log('Fetching details for place:', p.place_id);
        const detailsUrl = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${p.place_id}&fields=${detailFields}&key=${API_KEY}`;
        const dresp = await fetch(detailsUrl);
        
        if (!dresp.ok) {
          console.error('Place details fetch failed for place_id:', p.place_id, 'status:', dresp.status);
          return {
            place_id: p.place_id,
            name: p.name,
            lat: p.geometry?.location?.lat,
            lng: p.geometry?.location?.lng,
            phone: null,
            address: p.vicinity || null,
            website: null,
            rating: p.rating ?? null,
            user_ratings_total: p.user_ratings_total ?? null,
            opening_hours: null,
            permanently_closed: false
          };
        }
        
        const djson: PlaceDetails = await dresp.json();
        const detail = djson.result || {};
        console.log('Place details response for', p.place_id, ':', detail);

        return {
          place_id: p.place_id,
          name: detail.name || p.name,
          lat: p.geometry?.location?.lat,
          lng: p.geometry?.location?.lng,
          phone: detail.formatted_phone_number || null,
          address: detail.formatted_address || p.vicinity || null,
          website: detail.website || null,
          rating: detail.rating ?? p.rating ?? null,
          user_ratings_total: detail.user_ratings_total ?? p.user_ratings_total ?? null,
          opening_hours: detail.opening_hours || null,
          permanently_closed: detail.permanently_closed || false
        };
      });
      
      const batchResults = await Promise.all(batchPromises);
      detailedPlaces.push(...batchResults);
      
      // Small delay between batches to avoid rate limiting
      if (i + batchSize < places.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    console.log('Detailed places:', detailedPlaces);

    return NextResponse.json({ 
      location: { lat, lng }, 
      results: detailedPlaces,
      nextPageToken: nearbyJson.next_page_token
    });
  } catch (err: unknown) {
    console.error('Unexpected error in handleSearch:', err);
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: "Server error", detail: errorMessage }, { status: 500 });
  }
}