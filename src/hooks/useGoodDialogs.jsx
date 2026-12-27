import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import SyncTradeGoodModal from '@/components/SyncTradeGoodModal';
import BulkSyncTradeGoodModal from '@/components/BulkSyncTradeGoodModal';
import MultiversalRemoveDialog from '@/components/MultiversalRemoveDialog';
import TradeGoodEditor from '@/components/TradeGoodEditor';

// What can be done with resources gathered from several planets: `show` one of
// { edit: item }, { copy: good }, { copyMany: goods, onDone }, { remove: records, from: universe name }
// (an `item` is one of mergeGoods'), and render `dialogs`.
export default function useGoodDialogs({ universes, worlds, reload }) {
  const [now, show] = useState({});
  const close = () => show({});

  // the same resource on its other planets and settlements changes too (each keeps its own place)
  const saveOthers = async (item, data) => {
    const shared = { ...data };
    ['universe_id', 'world_id', 'settlement_id', 'is_custom'].forEach((k) => delete shared[k]);
    const others = item.ids.filter((i) => i !== item.good.id);
    if (others.length) await base44.entities.TradeGood.bulkUpdate(others.map((id) => ({ id, ...shared }))).catch((err) => console.error(err));
    reload();
  };

  const dialogs = (
    <>
      {now.edit && (
        <TradeGoodEditor good={now.edit.good} universeId={now.edit.good.universe_id} worldId={now.edit.good.world_id}
          onClose={close} onSaved={(data) => saveOthers(now.edit, data)} />
      )}
      {now.copy && (
        <SyncTradeGoodModal good={now.copy} universes={universes} worlds={worlds} onClose={close} onSynced={() => { close(); reload(); }} />
      )}
      {now.copyMany && (
        <BulkSyncTradeGoodModal goods={now.copyMany} universes={universes} worlds={worlds} onClose={close}
          onSynced={() => { now.onDone?.(); close(); reload(); }} />
      )}
      {now.remove && (
        <MultiversalRemoveDialog records={now.remove} universeName={now.from} worlds={worlds} onClose={close} onChanged={reload} />
      )}
    </>
  );
  return { show, dialogs };
}
