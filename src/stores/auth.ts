import { defineStore } from 'pinia'
import { supabase, type User, type Session } from '@/lib/supabase'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    user: null as User | null,
    session: null as Session | null,
    loading: false,
    error: null as string | null
  }),

  getters: {
    isAuthenticated: (state): boolean => !!state.user,
    userEmail: (state): string => state.user?.email || '',
    // Extraer el nombre de usuario (antes del @)
    userName: (state): string => {
      const email = state.user?.email || ''
      return email.split('@')[0] || 'Usuario'
    },
    userRole: (state): string => {
      return state.user?.user_metadata?.rol || 'admin'
    },
    userFullName: (state): string => {
      return state.user?.user_metadata?.nombre || state.user?.email?.split('@')[0] || 'Admin'
    }
  },

  actions: {
    // Login con usuario (agrega @admin.com automáticamente)
    async login(username: string, password: string) {
      this.loading = true
      this.error = null
      
      try {
        // Convertir usuario a email
        const email = `${username}@admin.com`
        
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password
        })
        
        if (error) throw error
        
        this.user = data.user as User
        this.session = data.session as Session
        
        // Guardar sesión
        localStorage.setItem('admin_session', JSON.stringify(data.session))
        
        return { success: true }
      } catch (error: any) {
        const message = error.message || 'Error al iniciar sesión'
        this.error = message
        return { success: false, error: message }
      } finally {
        this.loading = false
      }
    },

    async logout() {
      this.loading = true
      
      try {
        const { error } = await supabase.auth.signOut()
        if (error) throw error
        
        this.user = null
        this.session = null
        localStorage.removeItem('admin_session')
        
        return { success: true }
      } catch (error: any) {
        const message = error.message || 'Error al cerrar sesión'
        this.error = message
        return { success: false, error: message }
      } finally {
        this.loading = false
      }
    },

    async checkAuth() {
      try {
        // Verificar sesión guardada
        const savedSession = localStorage.getItem('admin_session')
        if (savedSession) {
          const session = JSON.parse(savedSession)
          const { data: { user } } = await supabase.auth.getUser()
          if (user) {
            this.user = user as User
            this.session = session as Session
          }
        }
        
        // También verificar con Supabase
        const { data: { session } } = await supabase.auth.getSession()
        
        if (session) {
          this.user = session.user as User
          this.session = session as Session
        }
        
        // Escuchar cambios en la autenticación
        supabase.auth.onAuthStateChange((_event, session) => {
          if (session) {
            this.session = session as Session
            this.user = session.user as User
            localStorage.setItem('admin_session', JSON.stringify(session))
          } else {
            this.user = null
            this.session = null
            localStorage.removeItem('admin_session')
          }
        })
      } catch (error) {
        console.error('Error verificando autenticación:', error)
      }
    }
  }
})