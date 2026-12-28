import React from 'react';
import { Link } from 'react-router-dom';
import { DoorOpen } from 'lucide-react';
import { inComputer } from '@/lib/room/computer';
import { RECORDS_NAME } from '@/lib/multiverse/records';

// The large way into the 3D hall, in the middle of a page. low: a little less high, where the page has much else to show
export default function RecordsBanner({ low = false }) {
  if (inComputer) return null; // (the screen of a room's own computer: the hall is no place for that)
  return (
    <Link to="/multiverse" state={{ hall: true }} className={`group relative mx-auto mb-10 flex w-full max-w-5xl items-center justify-center overflow-hidden rounded-3xl border border-amber-300/50 text-center text-white shadow-xl transition-shadow hover:shadow-2xl hover:shadow-amber-500/20 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300 ${low ? 'min-h-[11rem] py-6 sm:min-h-[13rem]' : 'min-h-[15rem] py-8 sm:min-h-[19rem]'}`}>
      <img src="/covers/akashic-records.jpg" alt="" className="absolute inset-0 h-full w-full bg-[#1a0f14] object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none" />
      <span className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, rgba(10,5,12,.8), rgba(10,5,12,.45) 55%, rgba(10,5,12,.15))' }} />
      <span className="relative flex flex-col items-center px-6" style={{ textShadow: '0 2px 12px rgba(0,0,0,.9)' }}>
        <span className="text-3xl font-bold tracking-tight sm:text-4xl">{RECORDS_NAME}</span>
        <span className="mt-2 max-w-md text-sm sm:text-base">Walk through your multiverse in 3D: a great library with a door to every universe.</span>
        <span className="mt-4 inline-flex items-center gap-2.5 rounded-full bg-amber-300 px-7 py-3 text-base font-bold text-stone-900 shadow-lg transition-colors group-hover:bg-amber-200 sm:text-lg" style={{ textShadow: 'none' }}><DoorOpen className="h-5 w-5" /> Enter in 3D</span>
      </span>
    </Link>
  );
}
