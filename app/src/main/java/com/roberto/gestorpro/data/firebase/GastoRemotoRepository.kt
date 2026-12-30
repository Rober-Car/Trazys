package com.roberto.gestorpro.data.firebase

import android.util.Log
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.roberto.gestorpro.data.entity.GastoEntity
import com.roberto.gestorpro.util.HidratacionMapeadores
import javax.inject.Inject
import javax.inject.Singleton

/**
 * GastoRemotoRepository
 * ---------------------
 * Espejo remoto de los gastos del negocio en Firestore (`gastos/{idGasto}`),
 * con el mismo idGasto que Room. Se usa para la sincronización web↔Android:
 * la web escribe/edita/elimina gastos en Firestore y Android los descarga en
 * Room al sincronizar. Las eliminaciones web dejan un tombstone en
 * `gastos_eliminados/{idGasto}` para que Android sepa qué borrar localmente.
 */
@Singleton
class GastoRemotoRepository @Inject constructor(
    private val auth: FirebaseAuth,
    private val db: FirebaseFirestore
) {

    companion object {
        private const val COLECCION_GASTOS = "gastos"
        private const val COLECCION_ELIMINADOS = "gastos_eliminados"
        private const val TAG = "GastoRemotoRepository"
    }

    private fun negocioIdDelAdmin(uid: String): String = uid

    suspend fun obtenerGastosRemotosDelNegocio(): List<GastoEntity> {
        val uid = auth.currentUser?.uid ?: return emptyList()
        val negocioId = negocioIdDelAdmin(uid)
        return db.collection(COLECCION_GASTOS)
            .whereEqualTo("negocioId", negocioId)
            .get()
            .esperar()
            .documents
            .mapNotNull { documento ->
                HidratacionMapeadores.gastoDeDocumento(
                    documento.data ?: emptyMap(),
                    negocioId
                )
            }
    }

    suspend fun obtenerGastosEliminadosRemotos(): List<Int> {
        val uid = auth.currentUser?.uid ?: return emptyList()
        val negocioId = negocioIdDelAdmin(uid)
        return db.collection(COLECCION_ELIMINADOS)
            .whereEqualTo("negocioId", negocioId)
            .get()
            .esperar()
            .documents
            .mapNotNull { documento ->
                (documento.data?.get("idGasto") as? Number)?.toInt()
                    ?: documento.id.toIntOrNull()
            }
    }

    suspend fun eliminarTombstoneGasto(idGasto: Int): ResultadoAutenticacion {
        return try {
            db.collection(COLECCION_ELIMINADOS)
                .document(idGasto.toString())
                .delete()
                .esperar()
            ResultadoAutenticacion(true, "Tombstone eliminado")
        } catch (e: Exception) {
            ResultadoAutenticacion(false, mensajeDe(e))
        }
    }

    suspend fun crearGastoRemoto(gasto: GastoEntity): ResultadoAutenticacion {
        return escribirGastoRemoto(gasto, "crear")
    }

    suspend fun actualizarGastoRemoto(gasto: GastoEntity): ResultadoAutenticacion {
        return escribirGastoRemoto(gasto, "actualizar")
    }

    suspend fun eliminarGastoRemoto(idGasto: Int): ResultadoAutenticacion {
        val uid = auth.currentUser?.uid
            ?: return ResultadoAutenticacion(false, "No hay ningún usuario autenticado")
        return try {
            val ref = db.collection(COLECCION_GASTOS).document(idGasto.toString())
            val existente = ref.get().esperar()
            if (existente.exists() && existente.data?.get("negocioId") != negocioIdDelAdmin(uid)) {
                return ResultadoAutenticacion(false, "El gasto pertenece a otro negocio")
            }
            ref.delete().esperar()
            db.collection(COLECCION_ELIMINADOS)
                .document(idGasto.toString())
                .set(
                    mapOf(
                        "idGasto" to idGasto,
                        "negocioId" to negocioIdDelAdmin(uid),
                        "fechaEliminacion" to System.currentTimeMillis()
                    )
                )
                .esperar()
            ResultadoAutenticacion(true, "Gasto eliminado")
        } catch (e: Exception) {
            Log.e(TAG, "Error eliminando gasto remoto idGasto=$idGasto", e)
            ResultadoAutenticacion(false, mensajeDe(e))
        }
    }

    private suspend fun escribirGastoRemoto(
        gasto: GastoEntity,
        operacion: String
    ): ResultadoAutenticacion {
        if (gasto.idGasto <= 0) {
            return ResultadoAutenticacion(false, "El gasto no tiene un id válido")
        }
        val uid = auth.currentUser?.uid
            ?: return ResultadoAutenticacion(false, "No hay ningún usuario autenticado")
        val negocioId = negocioIdDelAdmin(uid)
        return try {
            val ref = db.collection(COLECCION_GASTOS).document(gasto.idGasto.toString())
            val existente = ref.get().esperar()
            if (existente.exists() && existente.data?.get("negocioId") != negocioId) {
                return ResultadoAutenticacion(false, "El gasto pertenece a otro negocio")
            }
            ref.set(
                mapOf(
                    "idGasto" to gasto.idGasto,
                    "negocioId" to negocioId,
                    "concepto" to gasto.concepto,
                    "importe" to gasto.importe,
                    "fecha" to gasto.fecha,
                    "observaciones" to gasto.observaciones
                )
            ).esperar()
            Log.i(TAG, "Gasto $operacion: idGasto=${gasto.idGasto} resultado=OK")
            ResultadoAutenticacion(true, "Gasto guardado")
        } catch (e: FirebaseFirestoreException) {
            Log.e(TAG, "Error $operacion gasto: idGasto=${gasto.idGasto} codigo=${e.code}", e)
            ResultadoAutenticacion(false, mensajeDe(e))
        } catch (e: Exception) {
            Log.e(TAG, "Error $operacion gasto: idGasto=${gasto.idGasto}", e)
            ResultadoAutenticacion(false, mensajeDe(e))
        }
    }

    private fun mensajeDe(error: Exception): String {
        val code = (error as? FirebaseFirestoreException)?.code
        return when (code) {
            FirebaseFirestoreException.Code.PERMISSION_DENIED ->
                "No tienes permisos para sincronizar el gasto."
            FirebaseFirestoreException.Code.UNAVAILABLE ->
                "Sin conexión con Firestore."
            else -> "No se ha podido sincronizar el gasto."
        }
    }
}
