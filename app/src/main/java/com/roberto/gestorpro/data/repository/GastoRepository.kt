package com.roberto.gestorpro.data.repository

import android.util.Log
import com.roberto.gestorpro.data.dao.GastoDao
import com.roberto.gestorpro.data.entity.GastoEntity
import com.roberto.gestorpro.data.firebase.GastoRemotoRepository
import com.roberto.gestorpro.util.IdMovimiento
import javax.inject.Inject
import kotlinx.coroutines.flow.Flow

class GastoRepository @Inject constructor(
    private val gastoDao: GastoDao,
    private val gastoRemotoRepository: GastoRemotoRepository
) {

    suspend fun insertarGasto(gasto: GastoEntity) {
        val conId = if (gasto.idGasto == 0) {
            gasto.copy(idGasto = IdMovimiento.nuevo())
        } else {
            gasto
        }
        gastoDao.insertarGasto(conId)
        try {
            gastoRemotoRepository.crearGastoRemoto(conId)
        } catch (e: Exception) {
            Log.w("GastoRepository", "No se pudo replicar el gasto ${conId.idGasto}", e)
        }
    }

    suspend fun actualizarGasto(gasto: GastoEntity) {
        gastoDao.actualizarGasto(gasto)
        try {
            gastoRemotoRepository.actualizarGastoRemoto(gasto)
        } catch (e: Exception) {
            Log.w("GastoRepository", "No se pudo actualizar remoto el gasto ${gasto.idGasto}", e)
        }
    }

    suspend fun eliminarGasto(gasto: GastoEntity) {
        gastoDao.eliminarGasto(gasto)
        try {
            gastoRemotoRepository.eliminarGastoRemoto(gasto.idGasto)
        } catch (e: Exception) {
            Log.w("GastoRepository", "No se pudo eliminar remoto el gasto ${gasto.idGasto}", e)
        }
    }

    fun obtenerTodosLosGastos(): Flow<List<GastoEntity>> {
        return gastoDao.obtenerTodosLosGastos()
    }

    suspend fun obtenerGastoPorId(idGasto: Int): GastoEntity? {
        return gastoDao.obtenerGastoPorId(idGasto)
    }
}
