import type { APIRoute } from 'astro';
import { lanternSvg } from '@/components/lantern/draw';

export const GET: APIRoute = () => new Response(lanternSvg(false), { headers: { 'Content-Type': 'image/svg+xml' } });
