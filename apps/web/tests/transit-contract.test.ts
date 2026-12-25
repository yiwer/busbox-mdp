import { it, expect } from 'vitest';
import { transitCapabilities } from '../src/api/transitCapabilities';
import lock from '../../../contracts/transit-data/v1.lock.json';
import source from '../../../contracts/transit-data/v1/examples/source.json';
import readonly from '../../../contracts/transit-data/v1/examples/readonly/source.json';
import { Command } from '../../../contracts/transit-data/v1/examples/exchange.json';

it('reads the locked examples and ignores unsupported capabilities without combining rules', () => {
  expect(lock.version).toBe(source.protocolVersion);
  const caps = transitCapabilities({...source,features:[...source.features,'future.write']});
  expect([...caps.features].sort()).toEqual([...source.features].sort());
  for (const cmd of Command) {
    const fields = Object.keys(cmd.patch);
    expect(caps.supports(cmd.action,cmd.context.kind,cmd.mode,fields)).toBe(true);
    expect(transitCapabilities(readonly).supports(cmd.action,cmd.context.kind,cmd.mode,fields)).toBe(false);
  }
  expect(caps.supports('pattern.replaceStops','live','direct',['stops'])).toBe(false);
  expect(caps.supports('stop.update','plan','direct',['name'])).toBe(false);
  expect(caps.supports('stop.update','live','direct',['name','future'])).toBe(false);
  expect(transitCapabilities({...source,protocolVersion:'2.0.0'}).features.size).toBe(0);
});
