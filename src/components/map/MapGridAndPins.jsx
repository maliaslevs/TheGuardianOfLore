import React, { useMemo } from 'react';
import HouseDots from './HouseDots';
import { isHousePin } from '@/lib/housePins';
import PinMarker from './PinMarker';
import PinTerritoryOutlines from './PinTerritoryOutlines';

// Lore pins (and their territory outlines) drawn over the studio map.
export default function MapGridAndPins({ showPins, pins, maps = [], width: W, height: H, zoom = 1, onPinClick, onPinMove, themeId = 'atlas' }) {
  const houses = useMemo(() => pins.filter(isHousePin), [pins]);
  if (!showPins) return null;
  return (
    <>
      <PinTerritoryOutlines pins={pins} maps={maps} width={W} height={H} themeId={themeId} />
      <HouseDots pins={houses} zoom={zoom} />
      {pins.filter(pin => !isHousePin(pin)).map(pin => (
        <PinMarker key={pin.id} pin={pin} width={W} height={H} zoom={zoom} onClick={onPinClick} onMove={onPinMove} themeId={themeId} />
      ))}
    </>
  );
}
