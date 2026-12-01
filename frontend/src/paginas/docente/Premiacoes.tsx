import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Box, Button, Card, CardActions, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItem, ListItemText, Stack, TextField, Typography,
} from '@mui/material';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import HowToVoteIcon from '@mui/icons-material/HowToVote';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { api, mensagemDeErro } from '../../api/cliente';
import { Carregando, ErroCarregamento, Titulo, Vazio } from '../../componentes/Comuns';
import { useNotificar } from '../../componentes/Notificacoes';

export interface TrabalhoVotacao { id: string; titulo: string; aluno: string; orientador: string | null }
export interface PremiacaoVotacao { id: string; nome: string; descricao: string; meusVotos: string[] }
export interface EventoVotacao {
  id: string;
  nome: string;
  edicao: string;
  data: string;
  trabalhos: TrabalhoVotacao[];
  premiacoes: PremiacaoVotacao[];
}

export const MAXIMO_VOTOS = 2;

export function useVotacoes() {
  return useQuery({ queryKey: ['docente', 'premiacoes'], queryFn: () => api.get<EventoVotacao[]>('/docente/premiacoes') });
}

// Títulos dos trabalhos votados pelo docente em uma premiação.
export function titulosVotados(evento: EventoVotacao, premiacao: PremiacaoVotacao) {
  return premiacao.meusVotos.map((id) => evento.trabalhos.find((t) => t.id === id)).filter((t): t is TrabalhoVotacao => !!t);
}

// Votação em duas etapas: primeiro o docente vê todas as premiações do evento (com os seus votos);
// depois escolhe uma premiação e, entre todos os TCCs do evento, vota em até dois.
export function Premiacoes() {
  const { data, isLoading, error } = useVotacoes();
  const [aberta, setAberta] = useState<{ eventoId: string; premiacaoId: string } | null>(null);
  if (isLoading) return <Carregando />;
  if (error || !data) return <ErroCarregamento erro={error} />;
  const eventoAberto = data.find((e) => e.id === aberta?.eventoId);
  const premiacaoAberta = eventoAberto?.premiacoes.find((p) => p.id === aberta?.premiacaoId);

  return (
    <>
      <Titulo titulo="Premiações" subtitulo="Escolha uma premiação e vote em até dois trabalhos. Você pode retirar ou trocar seus votos enquanto a votação estiver aberta." />
      {data.length === 0 && <Vazio>Nenhuma premiação aberta para votação no momento.</Vazio>}
      {data.map((evento) => (
        <Box key={evento.id} sx={{ mb: 4 }}>
          <Typography variant="h2" component="h2" sx={{ mb: 2 }}>
            {evento.nome} {evento.edicao} <Typography component="span" color="text.secondary">— {evento.data} · {evento.trabalhos.length} trabalho(s)</Typography>
          </Typography>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr', lg: '1fr 1fr 1fr' } }}>
            {evento.premiacoes.map((p) => {
              const votados = titulosVotados(evento, p);
              return (
                <Card key={p.id} sx={{ display: 'flex', flexDirection: 'column' }}>
                  <CardContent sx={{ flexGrow: 1 }}>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                      <EmojiEventsIcon color="warning" />
                      <Typography variant="h3" component="h3">{p.nome}</Typography>
                    </Stack>
                    {p.descricao && <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{p.descricao}</Typography>}
                    <Chip size="small" icon={<HowToVoteIcon />} color={votados.length === MAXIMO_VOTOS ? 'success' : votados.length ? 'primary' : 'default'} variant="outlined"
                      label={`${votados.length} de ${MAXIMO_VOTOS} votos usados`} sx={{ mb: 1 }} />
                    {votados.length === 0 ? <Typography variant="body2" color="text.secondary">Você ainda não votou nesta premiação.</Typography> : (
                      <List dense disablePadding>
                        {votados.map((t) => (
                          <ListItem key={t.id} disableGutters>
                            <CheckCircleIcon color="success" fontSize="small" sx={{ mr: 1 }} />
                            <ListItemText primary={t.titulo} secondary={t.aluno} />
                          </ListItem>
                        ))}
                      </List>
                    )}
                  </CardContent>
                  <CardActions>
                    <Button variant={votados.length ? 'outlined' : 'contained'} startIcon={<HowToVoteIcon />} onClick={() => setAberta({ eventoId: evento.id, premiacaoId: p.id })}>
                      {votados.length ? 'Alterar votos' : 'Votar'}
                    </Button>
                  </CardActions>
                </Card>
              );
            })}
          </Box>
        </Box>
      ))}
      {eventoAberto && premiacaoAberta && <DialogoVotacao evento={eventoAberto} premiacao={premiacaoAberta} aoFechar={() => setAberta(null)} />}
    </>
  );
}

function DialogoVotacao({ evento, premiacao, aoFechar }: { evento: EventoVotacao; premiacao: PremiacaoVotacao; aoFechar: () => void }) {
  const notificar = useNotificar();
  const cliente = useQueryClient();
  const [filtro, setFiltro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const restantes = MAXIMO_VOTOS - premiacao.meusVotos.length;
  const termo = filtro.trim().toLowerCase();
  const trabalhos = evento.trabalhos.filter((t) => !termo || t.titulo.toLowerCase().includes(termo) || t.aluno.toLowerCase().includes(termo));

  const alternar = async (trabalhoId: string, votado: boolean) => {
    setOcupado(true);
    try {
      if (votado) await api.del(`/docente/premiacoes/${premiacao.id}/votos/${trabalhoId}`);
      else await api.post(`/docente/premiacoes/${premiacao.id}/votos`, { trabalhoId });
      notificar(votado ? 'Voto retirado.' : 'Voto registrado.');
      await cliente.invalidateQueries({ queryKey: ['docente', 'premiacoes'] });
    } catch (e) {
      notificar(mensagemDeErro(e), 'error');
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Dialog open onClose={aoFechar} maxWidth="md" fullWidth>
      <DialogTitle>
        <Stack direction="row" spacing={1} alignItems="center"><EmojiEventsIcon color="warning" /><span>{premiacao.nome}</span></Stack>
        <Typography variant="body2" color="text.secondary">
          {restantes > 0 ? `Escolha até ${restantes} trabalho(s).` : 'Seus 2 votos foram registrados. Retire um voto para escolher outro trabalho.'}
        </Typography>
      </DialogTitle>
      <DialogContent dividers>
        {evento.trabalhos.length > 6 && <TextField size="small" fullWidth label="Filtrar por título ou aluno" value={filtro} onChange={(e) => setFiltro(e.target.value)} sx={{ mb: 2 }} />}
        <Stack spacing={1.5}>
          {trabalhos.map((t) => {
            const votado = premiacao.meusVotos.includes(t.id);
            return (
              <Card key={t.id} variant="outlined" sx={votado ? { borderColor: 'success.main', borderWidth: 2 } : undefined}>
                <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'center', justifyContent: 'space-between', py: 1.5, '&:last-child': { pb: 1.5 } }}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography fontWeight={700}>{t.titulo}</Typography>
                    <Typography variant="body2" color="text.secondary">{t.aluno}{t.orientador ? ` · orientação: ${t.orientador}` : ''}</Typography>
                  </Box>
                  <Button size="small" sx={{ flexShrink: 0 }} variant={votado ? 'outlined' : 'contained'} color={votado ? 'success' : 'primary'}
                    startIcon={votado ? <CheckCircleIcon /> : <HowToVoteIcon />} disabled={ocupado || (!votado && restantes === 0)} onClick={() => void alternar(t.id, votado)}>
                    {votado ? 'Retirar voto' : 'Votar'}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
          {trabalhos.length === 0 && <Vazio>Nenhum trabalho encontrado.</Vazio>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="contained" onClick={aoFechar}>Concluir</Button>
      </DialogActions>
    </Dialog>
  );
}
