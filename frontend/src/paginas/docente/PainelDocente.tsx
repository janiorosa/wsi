import { Link as RouterLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Chip, List, ListItemButton, ListItemText, Stack, Typography } from '@mui/material';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import SchoolIcon from '@mui/icons-material/School';
import DrawIcon from '@mui/icons-material/Draw';
import CampaignIcon from '@mui/icons-material/Campaign';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import { api } from '../../api/cliente';
import { CartaoResumo, Carregando, ErroCarregamento, EstadoChip, Grade, Secao, Titulo, Vazio } from '../../componentes/Comuns';
import { useSessao } from '../../sessao/SessaoContexto';
import { estadosTrabalho, rotulo } from '../../utilitarios/rotulos';
import { FormularioAvaliacao } from './FormularioAvaliacao';
import { MAXIMO_VOTOS, titulosVotados, useVotacoes } from './Premiacoes';

export interface ItemAvaliacao { trabalhoId: string; titulo: string; aluno: string; evento: string | null; dataEvento: string | null; papel: string; estadoAvaliacao: string; nota: string | null; estadoTrabalho: string }
export interface ItemATA { ataId: string; trabalhoId: string; titulo: string; aluno: string; evento: string; estado: string; posicaoAtual: number; minhaOrdem: number; meuRotulo: string; jaAssinei: boolean; minhaVez: boolean; aguardando: string; totalSignatarios: number }
export interface Orientando { vinculoId: string; alunoId: string; nome: string; email: string; matricula: string; desde: string; trabalhoId: string | null; titulo: string | null; estadoTrabalho: string | null; evento: string | null; temArtigo: boolean; temApresentacao: boolean; declaracaoAssinada: boolean; pendencias: string[] }
interface Painel { avaliacoesPendentes: ItemAvaliacao[]; avaliacoesConcluidas: number; atasMinhaVez: ItemATA[]; atasAguardandoOutros: number; orientandos: Orientando[]; eventosComoApresentador: number; criteriosConfigurados: boolean }

export function PainelDocente() {
  const { sessao } = useSessao();
  const { data, isLoading, error } = useQuery({ queryKey: ['docente', 'painel'], queryFn: () => api.get<Painel>('/docente/painel'), refetchInterval: 20000 });
  const { data: votacoes } = useVotacoes();
  const premiacoesAbertas = (votacoes ?? []).reduce((n, e) => n + e.premiacoes.length, 0);
  const votosPendentes = (votacoes ?? []).reduce((n, e) => n + e.premiacoes.filter((p) => p.meusVotos.length === 0).length, 0);
  return (
    <>
      <Titulo
        titulo={`Olá, ${sessao.usuario?.nome.split(' ')[0] ?? ''}`}
        subtitulo="Avaliação e orientação no mesmo lugar."
        acoes={
          <>
            <Button variant="contained" size="large" startIcon={<FactCheckIcon />} component={RouterLink} to="/docente/avaliar">AVALIAR</Button>
            <Button variant="outlined" size="large" startIcon={<SchoolIcon />} component={RouterLink} to="/docente/orientandos">MEUS ORIENTANDOS</Button>
          </>
        }
      />
      {isLoading && <Carregando />}
      {error && <ErroCarregamento erro={error} />}
      {data && (
        <>
          {data.atasMinhaVez.length > 0 && (
            <Alert severity="warning" sx={{ mb: 3 }} action={<Button color="inherit" component={RouterLink} to="/docente/atas">Assinar</Button>}>
              <strong>É a sua vez de assinar {data.atasMinhaVez.length} ATA(s).</strong>
            </Alert>
          )}
          {votosPendentes > 0 && (
            <Alert severity="info" icon={<EmojiEventsIcon />} sx={{ mb: 3 }} action={<Button color="inherit" component={RouterLink} to="/docente/premiacoes">Votar</Button>}>
              <strong>Premiações abertas para votação.</strong> Vote em até dois trabalhos por premiação.
            </Alert>
          )}
          {!data.criteriosConfigurados && <Alert severity="info" sx={{ mb: 3 }}>A administração ainda não cadastrou o critério geral de avaliação.</Alert>}
          <Secao titulo={`Trabalhos para avaliar (${data.avaliacoesPendentes.length})`} dica="Digite a nota: ela é salva automaticamente e pode ser alterada até você clicar em Enviar avaliação."
            acoes={<Button component={RouterLink} to="/docente/avaliar">Ver todas</Button>}>
            {data.avaliacoesPendentes.length === 0 ? <Vazio>Nenhuma avaliação pendente.</Vazio> : (
              data.avaliacoesPendentes.map((a) => <FormularioAvaliacao key={a.trabalhoId} trabalhoId={a.trabalhoId} compacto />)
            )}
          </Secao>
          {premiacoesAbertas > 0 && (
            <Secao titulo="Meus votos nas premiações" dica="Você vota em até dois trabalhos por premiação e pode trocar os votos enquanto a votação estiver aberta."
              acoes={<Button component={RouterLink} to="/docente/premiacoes" startIcon={<EmojiEventsIcon />}>Votar / alterar votos</Button>}>
              {(votacoes ?? []).map((e) => (
                <Box key={e.id} sx={{ mb: 2 }}>
                  {(votacoes ?? []).length > 1 && <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{e.nome} {e.edicao}</Typography>}
                  <List dense disablePadding>
                    {e.premiacoes.map((p) => {
                      const votados = titulosVotados(e, p);
                      return (
                        <ListItemButton key={p.id} component={RouterLink} to="/docente/premiacoes" sx={{ borderRadius: 2 }}>
                          <ListItemText
                            primary={<Stack direction="row" spacing={1} alignItems="center"><EmojiEventsIcon color="warning" fontSize="small" /><strong>{p.nome}</strong>
                              <Chip size="small" variant="outlined" label={`${votados.length} de ${MAXIMO_VOTOS}`} /></Stack>}
                            secondary={votados.length ? votados.map((t) => `“${t.titulo}”`).join(' · ') : 'Você ainda não votou nesta premiação.'}
                          />
                        </ListItemButton>
                      );
                    })}
                  </List>
                </Box>
              ))}
            </Secao>
          )}
          <Grade>
            <CartaoResumo titulo="Avaliações pendentes" valor={data.avaliacoesPendentes.length} icone={<FactCheckIcon />} para="/docente/avaliar" alerta={data.avaliacoesPendentes.length > 0} />
            <CartaoResumo titulo="Avaliações concluídas" valor={data.avaliacoesConcluidas} icone={<FactCheckIcon />} para="/docente/avaliar" />
            <CartaoResumo titulo="ATAs aguardando sua assinatura" valor={data.atasMinhaVez.length} descricao={`${data.atasAguardandoOutros} aguardando outros signatários`} icone={<DrawIcon />} para="/docente/atas" alerta={data.atasMinhaVez.length > 0} />
            <CartaoResumo titulo="Orientandos" valor={data.orientandos.length} icone={<SchoolIcon />} para="/docente/orientandos" />
            {data.eventosComoApresentador > 0 && <CartaoResumo titulo="Eventos como apresentador" valor={data.eventosComoApresentador} icone={<CampaignIcon />} para="/docente/apresentador" />}
            {premiacoesAbertas > 0 && <CartaoResumo titulo="Premiações em votação" valor={premiacoesAbertas} descricao={votosPendentes > 0 ? `${votosPendentes} sem o seu voto` : 'Você já votou'} icone={<EmojiEventsIcon />} para="/docente/premiacoes" alerta={votosPendentes > 0} />}
          </Grade>
          <Secao titulo="Meus orientandos" acoes={<Button component={RouterLink} to="/docente/orientandos">Ver todos</Button>}>
            {data.orientandos.length === 0 ? (
              <Vazio>Você ainda não tem orientandos. <Button component={RouterLink} to="/docente/orientandos">Vincular aluno</Button></Vazio>
            ) : (
              <List>
                {data.orientandos.map((o) => (
                  <ListItemButton key={o.vinculoId} component={RouterLink} to={o.trabalhoId ? `/docente/trabalhos/${o.trabalhoId}` : '/docente/orientandos'}>
                    <ListItemText
                      primary={<Stack direction="row" spacing={1} alignItems="center"><span>{o.nome}</span>{o.estadoTrabalho && <EstadoChip estado={o.estadoTrabalho} rotulo={rotulo(estadosTrabalho, o.estadoTrabalho)} />}</Stack>}
                      secondary={o.titulo || 'Trabalho ainda não cadastrado'}
                    />
                    <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ maxWidth: 420, justifyContent: 'flex-end' }}>
                      {o.pendencias.slice(0, 3).map((p) => <Chip key={p} size="small" color="warning" variant="outlined" label={p} />)}
                      {o.pendencias.length > 3 && <Typography variant="caption">+{o.pendencias.length - 3}</Typography>}
                    </Stack>
                  </ListItemButton>
                ))}
              </List>
            )}
          </Secao>
        </>
      )}
    </>
  );
}
