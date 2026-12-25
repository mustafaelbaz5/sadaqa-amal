import type { APIRoute } from 'astro';
import { lanternSvg } from '@/components/lantern/draw';

export const GET: APIRoute = () => new Response(lanternSvg(true), { headers: { 'Content-Type': 'image/svg+xml' } });
