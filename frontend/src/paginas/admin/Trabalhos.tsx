import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, Card, Chip, FormControlLabel, Stack, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography } from '@mui/material';
import EventIcon from '@mui/icons-material/Event';
import { api } from '../../api/cliente';
import { Carregando, ErroCarregamento, EstadoChip, Titulo, Vazio } from '../../componentes/Comuns';
import { DialogoAssociarEvento, type TrabalhoAdmin } from '../../componentes/DialogoAssociarEvento';
import { estadosTrabalho, rotulo } from '../../utilitarios/rotulos';

// Todos os TCCs: o ADMIN associa qualquer trabalho a um evento (como o orientador) ou o remove do evento.
export function Trabalhos() {
  const [busca, setBusca] = useState('');
  const [semEvento, setSemEvento] = useState(false);
  const [editando, setEditando] = useState<TrabalhoAdmin | null>(null);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'trabalhos', 'lista', busca, semEvento],
    queryFn: () => api.get<TrabalhoAdmin[]>(`/admin/trabalhos?busca=${encodeURIComponent(busca)}${semEvento ? '&semEvento=1' : ''}`),
  });
  return (
    <>
      <Titulo titulo="Trabalhos (TCCs)" subtitulo="Associe qualquer trabalho a um evento, como faria o orientador. Para evento já ocorrido, informe uma justificativa (exceção administrativa)." />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} sx={{ mb: 2 }}>
        <TextField size="small" label="Buscar por aluno ou título" value={busca} onChange={(e) => setBusca(e.target.value)} sx={{ minWidth: 320 }} />
        <FormControlLabel control={<Switch checked={semEvento} onChange={(_, v) => setSemEvento(v)} />} label="Somente trabalhos sem evento" />
      </Stack>
      {isLoading && <Carregando />}
      {error && <ErroCarregamento erro={error} />}
      {data && (data.length === 0 ? <Vazio>Nenhum trabalho encontrado.</Vazio> : (
        <Card><Box sx={{ overflowX: 'auto' }}>
          <Table>
            <TableHead><TableRow><TableCell>Trabalho</TableCell><TableCell>Aluno</TableCell><TableCell>Orientador</TableCell><TableCell>Evento</TableCell><TableCell>Situação</TableCell><TableCell /></TableRow></TableHead>
            <TableBody>
              {data.map((t) => (
                <TableRow key={t.id} hover>
                  <TableCell>{t.titulo || <em>sem título</em>}</TableCell>
                  <TableCell>{t.aluno}</TableCell>
                  <TableCell>{t.orientador ?? '—'}</TableCell>
                  <TableCell>
                    {t.evento ? <>{t.evento}{t.sessao && <Typography variant="caption" display="block">{t.sessao}</Typography>}</> : <Chip size="small" color="warning" variant="outlined" label="Sem evento" />}
                    {t.excecaoEventoPassado && <Tooltip title={t.excecaoEventoPassado}><Chip size="small" variant="outlined" label="Exceção" sx={{ ml: 1 }} /></Tooltip>}
                  </TableCell>
                  <TableCell><EstadoChip estado={t.estado} rotulo={rotulo(estadosTrabalho, t.estado)} /></TableCell>
                  <TableCell align="right">
                    <Tooltip title={t.possuiAta ? 'O trabalho já possui ATA: o orientador precisa reiniciar o processo da ATA para trocar o evento.' : ''}>
                      <span>
                        <Button size="small" variant={t.evento ? 'outlined' : 'contained'} startIcon={<EventIcon />} disabled={t.possuiAta} onClick={() => setEditando(t)}>
                          {t.evento ? 'Alterar evento' : 'Associar a evento'}
                        </Button>
                      </span>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box></Card>
      ))}
      <DialogoAssociarEvento aberto={!!editando} trabalho={editando} aoFechar={(salvou) => { setEditando(null); if (salvou) void refetch(); }} />
    </>
  );
}
