package com.roberto.gestorpro.data.repository

import android.util.Log
import androidx.room.withTransaction
import com.google.firebase.auth.FirebaseAuth
import com.roberto.gestorpro.data.database.ClientesDatabase
import com.roberto.gestorpro.data.firebase.EstadoNegocioDeCuenta
import com.roberto.gestorpro.data.firebase.GastoRemotoRepository
import com.roberto.gestorpro.data.firebase.MovimientoRemotoRepository
import com.roberto.gestorpro.data.firebase.NegocioRepository
import java.util.concurrent.atomic.AtomicBoolean
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * SincronizadorCambiosWeb
 * -----------------------
 * Descarga los cambios realizados desde Trazys Web (movimientos y gastos) a
 * Room cuando la app Android se abre o vuelve a primer plano. No usa listeners
 * en tiempo real: es una reconciliación puntual, best-effort y con control de
 * concurrencia.
 *
 * - Upsert de los documentos remotos por id (Firestore manda para esos datos).
 * - Borrado local de los ids presentes en `movimientos_eliminados` /
 *   `gastos_eliminados` (tombstones creados por la web) y posterior limpieza
 *   de esos tombstones.
 * - Recalcula la morosidad/deuda local de los clientes afectados.
 */
@Singleton
class SincronizadorCambiosWeb @Inject constructor(
    private val auth: FirebaseAuth,
    private val database: ClientesDatabase,
    private val negocioRepository: NegocioRepository,
    private val movimientoRemotoRepository: MovimientoRemotoRepository,
    private val gastoRemotoRepository: GastoRemotoRepository,
    private val movimientoRepository: MovimientoRepository
) {

    companion object {
        private const val TAG = "SincronizadorCambiosWeb"
    }

    private val enCurso = AtomicBoolean(false)

    suspend fun sincronizarSiProcede() {
        val uid = auth.currentUser?.uid ?: return
        if (!enCurso.compareAndSet(false, true)) return
        try {
            val estado = negocioRepository.estadoNegocioDeCuenta()
            if (estado !is EstadoNegocioDeCuenta.ConNegocio) return
            if (estado.negocioId != uid) return
            sincronizar(estado.negocioId)
        } catch (e: Exception) {
            Log.w(TAG, "Sincronización web→Room incompleta; se reintentará al reanudar", e)
        } finally {
            enCurso.set(false)
        }
    }

    private suspend fun sincronizar(negocioId: String) {
        val movimientos = movimientoRemotoRepository.obtenerMovimientosRemotosDelNegocio()
        val movimientosEliminados =
            movimientoRemotoRepository.obtenerMovimientosEliminadosRemotos()
        val gastos = gastoRemotoRepository.obtenerGastosRemotosDelNegocio()
        val gastosEliminados =
            gastoRemotoRepository.obtenerGastosEliminadosRemotos()

        val clientesAfectados = mutableSetOf<Int>()
        withContext(Dispatchers.IO) {
            database.withTransaction {
                val movimientoDao = database.movimientoDao()
                val gastoDao = database.gastoDao()

                for (idMovimiento in movimientosEliminados) {
                    val local = movimientoDao.obtenerMovimientoPorId(idMovimiento)
                    if (local != null) {
                        clientesAfectados.add(local.idCliente)
                        movimientoDao.eliminarMovimiento(local)
                    }
                }
                for (movimiento in movimientos) {
                    movimientoDao.insertarMovimiento(movimiento)
                    clientesAfectados.add(movimiento.idCliente)
                }

                for (idGasto in gastosEliminados) {
                    val local = gastoDao.obtenerGastoPorId(idGasto)
                    if (local != null) {
                        gastoDao.eliminarGasto(local)
                    }
                }
                for (gasto in gastos) {
                    gastoDao.insertarGasto(gasto)
                }
            }
        }

        for (idMovimiento in movimientosEliminados) {
            movimientoRemotoRepository.eliminarTombstoneMovimiento(idMovimiento)
        }
        for (idGasto in gastosEliminados) {
            gastoRemotoRepository.eliminarTombstoneGasto(idGasto)
        }

        for (idCliente in clientesAfectados) {
            try {
                val existe = withContext(Dispatchers.IO) {
                    database.clienteDao().obtenerClientePorIdDao(idCliente) != null
                }
                if (existe) {
                    movimientoRepository.recalcularMorosidadDeCliente(idCliente)
                }
            } catch (e: Exception) {
                Log.w(TAG, "No se pudo recalcular morosidad del cliente $idCliente", e)
            }
        }
        Log.i(
            TAG,
            "Sync web→Room negocio=$negocioId movimientos=${movimientos.size} " +
                "movElim=${movimientosEliminados.size} gastos=${gastos.size} " +
                "gastosElim=${gastosEliminados.size}"
        )
    }
}
