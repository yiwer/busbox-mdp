import { useLocation } from '@tanstack/react-router';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading, Text } from '@astryxdesign/core/Text';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { parseRootSearch } from '../router/searchParams';
import { useSession } from '../api/ApiContext';

function usePage() {
  const { session } = useSession();
  const location = useLocation();
  const { track, lang } = parseRootSearch(location.search);
  const en = lang === 'en-US';
  const go = (path: string) => window.location.assign(path + '?' + new URLSearchParams({track, lang}));
  const position = track === 'live' ? (en ? 'Live' : '直接修改') : (en ? 'Workspace ' : '工作空间 ') + track;
  return { en, go, position, session, path: location.pathname };
}

const entries = [
  ['/stops', '站点与地图', 'Stops', '核对站名、方位和途经线路', 'Check names, directions and passing lines'],
  ['/lines', '线路与走向', 'Lines', '维护票价、班次和停靠次序', 'Edit fares, timetables and stop order'],
  ['/workspaces', '变更工作空间', 'Workspaces', '比较本期变更与正式态，处理冲突', 'Review changes and conflicts'],
  ['/supply', '供数与回执', 'Supply', '查看站线供数范围与开通状态', 'Check data sharing status'],
];

export function OverviewRouteView() {
  const { en, go, position } = usePage();
  return <VStack gap={5} padding={6}>
    <Text color="secondary">Busbox · {position}</Text>
    <Heading level={2}>{en ? 'Transit network' : '线网主数据'}</Heading>
    {entries.map(([path, zh, english, detail, description]) =>
      <Card key={path} padding={5}>
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={3}>
          <Text>{en ? description : detail}</Text>
          <Button label={en ? english : zh} onClick={() => go(path)} />
        </HStack>
      </Card>
    )}
  </VStack>;
}

export function DataPage() {
  const { en, go, position } = usePage();
  return <VStack gap={4} padding={6}>
    <Heading level={2}>{en ? 'Network supply' : '供数与回执'}</Heading>
    <Text>{position}</Text>
    <Text>{en ? 'Provider integration pending. No receipt lookup available.' :
      '站点、线路、走向和停靠由本应用维护。供数服务尚未接入，暂不能查询命令回执。'}</Text>
    <Button label={en ? 'Check changes' : '核对变更'} onClick={() => go('/workspaces')} />
  </VStack>;
}
