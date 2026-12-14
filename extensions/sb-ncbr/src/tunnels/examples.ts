/**
 * Copyright (c) 2024 mol* contributors, licensed under MIT, See LICENSE file for more info.
 *
 * @author Dušan Veľký <dvelky@mail.muni.cz>
 */

import { PluginContext } from '@molstar/plugin/context';
import { type ChannelsDBdata, type Tunnel, type TunnelDB, tunnelFromChannelsDB } from './data-model.js';
import { addTunnelRepresentations, SelectTunnel, TunnelFromRawData, TunnelsFromRawData } from './representation.js';

export const DB_URL = 'https://channelsdb2.biodata.ceitec.cz/api/channels/';
export const SUB_DB = 'pdb';
export const CHANNEL = '1ymg';

export const URL = `${DB_URL}${SUB_DB}/${CHANNEL}`;

export async function runVisualizeTunnels(plugin: PluginContext, url: string = URL) {
  const update = plugin.build();

  const response = await (await fetch(url)).json();

  const tunnels: Tunnel[] = [];
  Object.entries(response.Channels as ChannelsDBdata).forEach(([key, values]) => {
    if (values.length > 0) {
      values.forEach((item: TunnelDB) => {
        tunnels.push(tunnelFromChannelsDB(item));
      });
    }
  });

  addTunnelRepresentations(update.toRoot().apply(TunnelsFromRawData, { data: tunnels }).apply(SelectTunnel));

  await update.commit();
}

export async function runVisualizeTunnel(plugin: PluginContext) {
  const update = plugin.build();

  const response = await (await fetch(URL)).json();

  const tunnel = response.Channels.TransmembranePores_MOLE[0];

  addTunnelRepresentations(
    update.toRoot().apply(TunnelFromRawData, {
      data: tunnelFromChannelsDB(tunnel),
    }),
  );

  await update.commit();
}
