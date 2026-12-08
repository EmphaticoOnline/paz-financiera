import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  Container,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Typography,
  Box,
  Button,
  CircularProgress,
  Checkbox,
  IconButton,
  Tooltip
} from "@mui/material";
import CloseIcon from '@mui/icons-material/Close';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const API_URL = import.meta.env.VITE_API_URL;

interface MensualidadDetalle {
  id: string;
  mes: string;
  numero_mensualidad: number;
  monto: number | string;
  comercio: string;
  concepto: string;
  meses_sin_intereses: number;
  compra_id: string;
  faltan: number;
  saldo_pendiente: number | string;
}

const toNumber = (valor: number | string | undefined | null) =>
  typeof valor === 'string' ? parseFloat(valor) || 0 : valor ?? 0;

const DetalleMensualidades = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  
  const mes = searchParams.get('mes');
  const tarjeta = searchParams.get('tarjeta');
  
  const [mensualidades, setMensualidades] = useState<MensualidadDetalle[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [orderBy, setOrderBy] = useState<keyof MensualidadDetalle>('comercio');
  const [orderDirection, setOrderDirection] = useState<'asc' | 'desc'>('asc');
  const [seleccionados, setSeleccionados] = useState<Set<string>>(new Set());

  const cargarDetalle = async () => {
    if (!mes || !tarjeta) {
      setError("Parámetros inválidos");
      return;
    }

    setLoading(true);
    setError("");
    
    try {
      const response = await fetch(
        `${API_URL}/mensualidades/detalle?mes=${encodeURIComponent(mes)}&tarjeta=${encodeURIComponent(tarjeta)}`
      );
      
      if (!response.ok) {
        throw new Error('Error al cargar datos');
      }
      
      const data = await response.json();
      setMensualidades(data);
      setSeleccionados(new Set());
    } catch (err) {
      setError("Error al cargar mensualidades");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDetalle();
  }, [mes, tarjeta]);

  const handleSort = (column: keyof MensualidadDetalle) => {
    const isAsc = orderBy === column && orderDirection === 'asc';
    setOrderDirection(isAsc ? 'desc' : 'asc');
    setOrderBy(column);
  };

  const mensualidadesOrdenadas = [...mensualidades].sort((a, b) => {
    let aValue = a[orderBy];
    let bValue = b[orderBy];

    if (aValue === undefined && bValue === undefined) return 0;
    if (aValue === undefined) return orderDirection === 'asc' ? 1 : -1;
    if (bValue === undefined) return orderDirection === 'asc' ? -1 : 1;

    if (orderBy === 'monto' || orderBy === 'saldo_pendiente' || orderBy === 'faltan') {
      aValue = toNumber(aValue as number | string);
      bValue = toNumber(bValue as number | string);
    }

    if (aValue < bValue) {
      return orderDirection === 'asc' ? -1 : 1;
    }
    if (aValue > bValue) {
      return orderDirection === 'asc' ? 1 : -1;
    }
    return 0;
  });

  const formatMonto = (monto: number | string) => {
    const valor = typeof monto === "string" ? parseFloat(monto) : monto;
    return `$${valor.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const parseMesString = (fecha: string | undefined | null) => {
    if (!fecha) return null;
    const [yearStr, monthStr] = fecha.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    if (!year || !month || month < 1 || month > 12) return null;
    const etiquetasMes = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    return {
      year,
      month,
      label: `${etiquetasMes[month - 1]} ${year}`,
      ymKey: `${yearStr}-${monthStr.padStart(2, '0')}`
    };
  };

  const formatFecha = (fecha: string) => {
    const parsed = parseMesString(fecha);
    return parsed ? parsed.label : '-';
  };

  const calcularTotal = () => {
    return mensualidades.reduce((sum, m) => {
      const monto = typeof m.monto === 'string' ? parseFloat(m.monto) : m.monto;
      return sum + monto;
    }, 0);
  };

  const movimientos = mensualidades.length;
  const totalMonto = calcularTotal();
  const totalSaldo = mensualidades.reduce((sum, m) => sum + toNumber(m.saldo_pendiente), 0);

  const filasSeleccionadas = mensualidades.filter(m => seleccionados.has(m.id));
  const sumaSeleccionMonto = filasSeleccionadas.reduce((sum, m) => sum + toNumber(m.monto), 0);
  const sumaSeleccionSaldo = filasSeleccionadas.reduce((sum, m) => sum + toNumber(m.saldo_pendiente), 0);
  const todosSeleccionados = mensualidades.length > 0 && filasSeleccionadas.length === mensualidades.length;
  const algunosSeleccionados = filasSeleccionadas.length > 0;

  const toggleFila = (id: string) => {
    setSeleccionados(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleTodos = () => {
    setSeleccionados(todosSeleccionados ? new Set() : new Set(mensualidades.map(m => m.id)));
  };

  const encabezadoOrdenable = (
    columna: keyof MensualidadDetalle,
    titulo: string,
    align: 'left' | 'center' | 'right' = 'left'
  ) => (
    <TableCell
      align={align}
      sx={{ color: 'white', cursor: 'pointer', userSelect: 'none', py: 0.75 }}
      onClick={() => handleSort(columna)}
    >
      <Box sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: align === 'right' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start',
        gap: 0.5
      }}>
        <strong>{titulo}</strong>
        {orderBy === columna && (
          orderDirection === 'asc' ? <ArrowUpwardIcon fontSize="small" /> : <ArrowDownwardIcon fontSize="small" />
        )}
      </Box>
    </TableCell>
  );

  const exportToExcel = () => {
    const data = mensualidadesOrdenadas.map((m) => ({
      Comercio: m.comercio,
      Concepto: m.concepto,
      'Mensualidad #': `${m.numero_mensualidad} de ${m.meses_sin_intereses}`,
      Faltan: m.faltan,
      Monto: toNumber(m.monto),
      'Saldo pendiente': toNumber(m.saldo_pendiente)
    }));

    data.push({
      Comercio: '',
      Concepto: 'Total',
      'Mensualidad #': '',
      Faltan: '',
      Monto: totalMonto,
      'Saldo pendiente': totalSaldo
    } as any);

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Detalle');
    ws['!cols'] = [
      { wch: 24 }, // Comercio
      { wch: 30 }, // Concepto
      { wch: 14 }, // Mensualidad #
      { wch: 8 },  // Faltan
      { wch: 12 }, // Monto
      { wch: 16 }  // Saldo pendiente
    ];

    const fecha = mes ? formatFecha(mes) : 'sin-fecha';
    const nombreTarjeta = tarjeta ?? 'tarjeta';
    XLSX.writeFile(wb, `detalle-${nombreTarjeta}-${fecha}.xlsx`);
  };

  const exportToPDF = () => {
    const doc = new jsPDF();

    doc.setFontSize(16);
    doc.text('Detalle de Mensualidades', 14, 15);
    doc.setFontSize(11);
    doc.text(`${tarjeta ?? ''} - ${mes ? formatFecha(mes) : ''}`, 14, 23);

    const body = mensualidadesOrdenadas.map((m) => [
      m.comercio,
      m.concepto || '-',
      `${m.numero_mensualidad} de ${m.meses_sin_intereses}`,
      String(m.faltan),
      formatMonto(m.monto),
      formatMonto(m.saldo_pendiente)
    ]);

    body.push(['', 'Total', '', '', formatMonto(totalMonto), formatMonto(totalSaldo)]);

    autoTable(doc, {
      startY: 30,
      head: [['Comercio', 'Concepto', 'Mensualidad #', 'Faltan', 'Monto', 'Saldo pendiente']],
      body,
      theme: 'grid',
      headStyles: { fillColor: [0, 51, 102], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 9, cellPadding: 3 },
      columnStyles: {
        0: { cellWidth: 38 },
        1: { cellWidth: 52 },
        2: { cellWidth: 26, halign: 'center' },
        3: { cellWidth: 16, halign: 'center' },
        4: { cellWidth: 25, halign: 'right' },
        5: { cellWidth: 25, halign: 'right' }
      }
    });

    const fecha = mes ? formatFecha(mes) : 'sin-fecha';
    const nombreTarjeta = tarjeta ?? 'tarjeta';
    doc.save(`detalle-${nombreTarjeta}-${fecha}.pdf`);
  };

  return (
    <Container maxWidth="lg" sx={{ pb: algunosSeleccionados ? 12 : 2 }}>
      <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', gap: 2 }}>
        <Button
          variant="outlined"
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate('/flujo')}
        >
          Regresar
        </Button>
        <Box>
          <Typography variant="h4" sx={{ color: '#333' }}>
            Detalle de Mensualidades
          </Typography>
          <Typography variant="h6" sx={{ color: '#666' }}>
            {tarjeta} - {mes ? formatFecha(mes) : ''}
          </Typography>
        </Box>
      </Box>

      {error && <Typography color="error" sx={{ mb: 2 }}>{error}</Typography>}
      
      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
          <CircularProgress />
        </Box>
      ) : (
        <>
          <Paper sx={{ mb: 2, p: 2, display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }} elevation={2}>
            <Box sx={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              <Box>
                <Typography variant="subtitle2" color="text.secondary">Movimientos</Typography>
                <Typography variant="h6">{movimientos}</Typography>
              </Box>
              <Box>
                <Typography variant="subtitle2" color="text.secondary">Suma de montos</Typography>
                <Typography variant="h6">{formatMonto(totalMonto)}</Typography>
              </Box>
              <Box>
                <Typography variant="subtitle2" color="text.secondary">Saldo pendiente</Typography>
                <Typography variant="h6">{formatMonto(totalSaldo)}</Typography>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant="outlined"
                size="small"
                startIcon={<FileDownloadIcon />}
                onClick={exportToExcel}
              >
                Excel
              </Button>
              <Button
                variant="outlined"
                size="small"
                startIcon={<PictureAsPdfIcon />}
                onClick={exportToPDF}
              >
                PDF
              </Button>
            </Box>
          </Paper>
          <TableContainer component={Paper}>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: '#003366' }}>
                  <TableCell padding="checkbox">
                    <Checkbox
                      size="small"
                      checked={todosSeleccionados}
                      indeterminate={algunosSeleccionados && !todosSeleccionados}
                      onChange={toggleTodos}
                      disabled={mensualidades.length === 0}
                      sx={{ color: 'white', '&.Mui-checked, &.MuiCheckbox-indeterminate': { color: 'white' } }}
                    />
                  </TableCell>
                  {encabezadoOrdenable('comercio', 'Comercio')}
                  {encabezadoOrdenable('concepto', 'Concepto')}
                  {encabezadoOrdenable('numero_mensualidad', 'Mensualidad #', 'center')}
                  {encabezadoOrdenable('faltan', 'Faltan', 'center')}
                  {encabezadoOrdenable('monto', 'Monto', 'right')}
                  {encabezadoOrdenable('saldo_pendiente', 'Saldo pendiente', 'right')}
                </TableRow>
              </TableHead>
              <TableBody>
                {mensualidadesOrdenadas.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                      No hay mensualidades pendientes para este mes
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {mensualidadesOrdenadas.map((m) => (
                      <TableRow 
                        key={m.id}
                        hover
                        selected={seleccionados.has(m.id)}
                        onClick={() => toggleFila(m.id)}
                        sx={{ cursor: 'pointer', '&:nth-of-type(odd)': { backgroundColor: 'action.hover' } }}
                      >
                        <TableCell padding="checkbox">
                          <Checkbox
                            size="small"
                            checked={seleccionados.has(m.id)}
                            onClick={(e) => e.stopPropagation()}
                            onChange={() => toggleFila(m.id)}
                          />
                        </TableCell>
                        <TableCell>{m.comercio}</TableCell>
                        <TableCell>{m.concepto || '-'}</TableCell>
                        <TableCell align="center">{m.numero_mensualidad} de {m.meses_sin_intereses}</TableCell>
                        <TableCell align="center">{m.faltan}</TableCell>
                        <TableCell align="right">{formatMonto(m.monto)}</TableCell>
                        <TableCell align="right">{formatMonto(m.saldo_pendiente)}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow sx={{ bgcolor: '#E3F2FD' }}>
                      <TableCell colSpan={5} align="right">
                        <strong>Total:</strong>
                      </TableCell>
                      <TableCell align="right">
                        <strong>{formatMonto(totalMonto)}</strong>
                      </TableCell>
                      <TableCell align="right">
                        <strong>{formatMonto(totalSaldo)}</strong>
                      </TableCell>
                    </TableRow>
                  </>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}

      {algunosSeleccionados && (
        <Paper
          elevation={8}
          sx={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1300,
            px: 3,
            py: 1.5,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            borderRadius: 2,
            bgcolor: '#003366',
            color: 'white',
            whiteSpace: 'nowrap'
          }}
        >
          <Box>
            <Typography variant="caption" sx={{ opacity: 0.8 }}>Seleccionados</Typography>
            <Typography variant="h6" sx={{ lineHeight: 1.2 }}>{filasSeleccionadas.length}</Typography>
          </Box>
          <Box>
            <Typography variant="caption" sx={{ opacity: 0.8 }}>Pago del mes</Typography>
            <Typography variant="h6" sx={{ lineHeight: 1.2 }}>{formatMonto(sumaSeleccionMonto)}</Typography>
          </Box>
          <Box>
            <Typography variant="caption" sx={{ opacity: 0.8 }}>Saldo pendiente</Typography>
            <Typography variant="h6" sx={{ lineHeight: 1.2 }}>{formatMonto(sumaSeleccionSaldo)}</Typography>
          </Box>
          <Tooltip title="Quitar selección">
            <IconButton size="small" onClick={() => setSeleccionados(new Set())} sx={{ color: 'white' }}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Paper>
      )}
    </Container>
  );
};

export default DetalleMensualidades;
