
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "admin_users": {
                  Row: {
                    "created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "admin_users_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"id": number,"metadata": NonNullable<Json>,"target_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"metadata"?: NonNullable<Json>,"target_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"metadata"?: NonNullable<Json>,"target_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"brand_profiles": {
                  Row: {
                    "company_name": string | null,"company_size": string | null,"contact_email": string | null,"contact_phone": string | null,"country": string | null,"created_at": string,"description": string | null,"industry": string | null,"logo_path": string | null,"preferred_platforms": (Database["public"]['Enums']["social_platform"])[],"updated_at": string,"user_id": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "company_name"?: string | null,"company_size"?: string | null,"contact_email"?: string | null,"contact_phone"?: string | null,"country"?: string | null,"created_at"?: string,"description"?: string | null,"industry"?: string | null,"logo_path"?: string | null,"preferred_platforms"?: (Database["public"]['Enums']["social_platform"])[],"updated_at"?: string,"user_id": string,"website"?: string | null
                  }
                  Update: {
                    "company_name"?: string | null,"company_size"?: string | null,"contact_email"?: string | null,"contact_phone"?: string | null,"country"?: string | null,"created_at"?: string,"description"?: string | null,"industry"?: string | null,"logo_path"?: string | null,"preferred_platforms"?: (Database["public"]['Enums']["social_platform"])[],"updated_at"?: string,"user_id"?: string,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "brand_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"brand_team_members": {
                  Row: {
                    "brand_id": string,"created_at": string,"email": string,"id": string,"member_id": string | null,"role": Database["public"]['Enums']["team_role"],"status": Database["public"]['Enums']["team_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id": string,"created_at"?: string,"email": string,"id"?: string,"member_id"?: string | null,"role"?: Database["public"]['Enums']["team_role"],"status"?: Database["public"]['Enums']["team_status"],"updated_at"?: string
                  }
                  Update: {
                    "brand_id"?: string,"created_at"?: string,"email"?: string,"id"?: string,"member_id"?: string | null,"role"?: Database["public"]['Enums']["team_role"],"status"?: Database["public"]['Enums']["team_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "brand_team_members_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brand_profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "brand_team_members_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"campaign_creators": {
                  Row: {
                    "campaign_id": string,"created_at": string,"creator_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id": string,"created_at"?: string,"creator_id": string
                  }
                  Update: {
                    "campaign_id"?: string,"created_at"?: string,"creator_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "campaign_creators_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "campaign_creators_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creator_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"campaigns": {
                  Row: {
                    "brand_id": string,"budget": number | null,"created_at": string,"currency": string,"description": string | null,"end_date": string | null,"id": string,"name": string,"platforms": (Database["public"]['Enums']["social_platform"])[],"start_date": string | null,"status": Database["public"]['Enums']["campaign_status"],"target_audience": string | null,"target_countries": (string)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id": string,"budget"?: number | null,"created_at"?: string,"currency"?: string,"description"?: string | null,"end_date"?: string | null,"id"?: string,"name": string,"platforms"?: (Database["public"]['Enums']["social_platform"])[],"start_date"?: string | null,"status"?: Database["public"]['Enums']["campaign_status"],"target_audience"?: string | null,"target_countries"?: (string)[],"updated_at"?: string
                  }
                  Update: {
                    "brand_id"?: string,"budget"?: number | null,"created_at"?: string,"currency"?: string,"description"?: string | null,"end_date"?: string | null,"id"?: string,"name"?: string,"platforms"?: (Database["public"]['Enums']["social_platform"])[],"start_date"?: string | null,"status"?: Database["public"]['Enums']["campaign_status"],"target_audience"?: string | null,"target_countries"?: (string)[],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "campaigns_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brand_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "created_at": string,"id": number,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"collaboration_events": {
                  Row: {
                    "actor_id": string | null,"created_at": string,"from_status": Database["public"]['Enums']["collaboration_status"] | null,"id": string,"note": string | null,"request_id": string,"terms": NonNullable<Json>,"to_status": Database["public"]['Enums']["collaboration_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["collaboration_status"] | null,"id"?: string,"note"?: string | null,"request_id": string,"terms": NonNullable<Json>,"to_status": Database["public"]['Enums']["collaboration_status"]
                  }
                  Update: {
                    "actor_id"?: string | null,"created_at"?: string,"from_status"?: Database["public"]['Enums']["collaboration_status"] | null,"id"?: string,"note"?: string | null,"request_id"?: string,"terms"?: NonNullable<Json>,"to_status"?: Database["public"]['Enums']["collaboration_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "collaboration_events_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "collaboration_events_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "collaboration_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"collaboration_requests": {
                  Row: {
                    "additional_info": string | null,"brand_id": string,"budget": number,"campaign_id": string | null,"campaign_name": string,"content_format": string,"created_at": string,"creator_id": string,"currency": string,"deadline": string,"deliverables": string,"description": string,"id": string,"platform": Database["public"]['Enums']["social_platform"],"status": Database["public"]['Enums']["collaboration_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "additional_info"?: string | null,"brand_id": string,"budget": number,"campaign_id"?: string | null,"campaign_name": string,"content_format": string,"created_at"?: string,"creator_id": string,"currency": string,"deadline": string,"deliverables": string,"description": string,"id"?: string,"platform": Database["public"]['Enums']["social_platform"],"status"?: Database["public"]['Enums']["collaboration_status"],"updated_at"?: string
                  }
                  Update: {
                    "additional_info"?: string | null,"brand_id"?: string,"budget"?: number,"campaign_id"?: string | null,"campaign_name"?: string,"content_format"?: string,"created_at"?: string,"creator_id"?: string,"currency"?: string,"deadline"?: string,"deliverables"?: string,"description"?: string,"id"?: string,"platform"?: Database["public"]['Enums']["social_platform"],"status"?: Database["public"]['Enums']["collaboration_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "collaboration_requests_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brand_profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "collaboration_requests_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "collaboration_requests_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creator_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"conversation_participants": {
                  Row: {
                    "blocked_at": string | null,"conversation_id": string,"created_at": string,"last_read_at": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "blocked_at"?: string | null,"conversation_id": string,"created_at"?: string,"last_read_at"?: string | null,"user_id": string
                  }
                  Update: {
                    "blocked_at"?: string | null,"conversation_id"?: string,"created_at"?: string,"last_read_at"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversation_participants_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conversation_participants_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"conversations": {
                  Row: {
                    "brand_id": string,"created_at": string,"creator_id": string,"id": string,"last_message_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id": string,"created_at"?: string,"creator_id": string,"id"?: string,"last_message_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "brand_id"?: string,"created_at"?: string,"creator_id"?: string,"id"?: string,"last_message_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conversations_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brand_profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "conversations_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creator_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"creator_categories": {
                  Row: {
                    "category_id": number,"created_at": string,"creator_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": number,"created_at"?: string,"creator_id": string
                  }
                  Update: {
                    "category_id"?: number,"created_at"?: string,"creator_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "creator_categories_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "creator_categories_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creator_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"creator_profiles": {
                  Row: {
                    "avatar_path": string | null,"bio": string | null,"contact_preference": Database["public"]['Enums']["contact_preference"],"country": string | null,"created_at": string,"currency": string,"display_name": string | null,"is_demo": boolean,"is_published": boolean,"is_visible": boolean,"languages": (string)[],"moderation_status": Database["public"]['Enums']["moderation_status"],"owner_active": boolean,"price_max": number | null,"price_min": number | null,"search_vector": unknown,"updated_at": string,"user_id": string,"username": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"bio"?: string | null,"contact_preference"?: Database["public"]['Enums']["contact_preference"],"country"?: string | null,"created_at"?: string,"currency"?: string,"display_name"?: string | null,"is_demo"?: boolean,"is_published"?: boolean,"is_visible"?: never,"languages"?: (string)[],"moderation_status"?: Database["public"]['Enums']["moderation_status"],"owner_active"?: boolean,"price_max"?: number | null,"price_min"?: number | null,"search_vector"?: never,"updated_at"?: string,"user_id": string,"username"?: string | null
                  }
                  Update: {
                    "avatar_path"?: string | null,"bio"?: string | null,"contact_preference"?: Database["public"]['Enums']["contact_preference"],"country"?: string | null,"created_at"?: string,"currency"?: string,"display_name"?: string | null,"is_demo"?: boolean,"is_published"?: boolean,"is_visible"?: never,"languages"?: (string)[],"moderation_status"?: Database["public"]['Enums']["moderation_status"],"owner_active"?: boolean,"price_max"?: number | null,"price_min"?: number | null,"search_vector"?: never,"updated_at"?: string,"user_id"?: string,"username"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "creator_profiles_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"eligibility_rules": {
                  Row: {
                    "country": string,"min_age": number
                  }
                  ComputedFields: never
                  Insert: {
                    "country": string,"min_age": number
                  }
                  Update: {
                    "country"?: string,"min_age"?: number
                  }
                  Relationships: [
                    
                  ]
                },"favorites": {
                  Row: {
                    "brand_id": string,"created_at": string,"creator_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand_id": string,"created_at"?: string,"creator_id": string
                  }
                  Update: {
                    "brand_id"?: string,"created_at"?: string,"creator_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favorites_brand_id_fkey"
      columns: ["brand_id"]
isOneToOne: false
      referencedRelation: "brand_profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "favorites_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creator_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "body": string,"conversation_id": string,"created_at": string,"id": string,"sender_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"conversation_id": string,"created_at"?: string,"id"?: string,"sender_id": string
                  }
                  Update: {
                    "body"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"sender_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "created_at": string,"data": NonNullable<Json>,"id": string,"read_at": string | null,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"data"?: NonNullable<Json>,"id"?: string,"read_at"?: string | null,"type": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"data"?: NonNullable<Json>,"id"?: string,"read_at"?: string | null,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"plan_limits": {
                  Row: {
                    "advanced_search": boolean,"analytics_days": number,"campaigns": boolean,"conversations_per_day": number,"extended_search": boolean,"max_favorites": number | null,"max_team_members": number,"messages_per_day": number,"plan": Database["public"]['Enums']["plan_tier"]
                  }
                  ComputedFields: never
                  Insert: {
                    "advanced_search": boolean,"analytics_days": number,"campaigns": boolean,"conversations_per_day": number,"extended_search": boolean,"max_favorites"?: number | null,"max_team_members": number,"messages_per_day": number,"plan": Database["public"]['Enums']["plan_tier"]
                  }
                  Update: {
                    "advanced_search"?: boolean,"analytics_days"?: number,"campaigns"?: boolean,"conversations_per_day"?: number,"extended_search"?: boolean,"max_favorites"?: number | null,"max_team_members"?: number,"messages_per_day"?: number,"plan"?: Database["public"]['Enums']["plan_tier"]
                  }
                  Relationships: [
                    
                  ]
                },"portfolio_items": {
                  Row: {
                    "created_at": string,"creator_id": string,"description": string | null,"id": string,"image_path": string | null,"title": string,"updated_at": string,"url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"creator_id": string,"description"?: string | null,"id"?: string,"image_path"?: string | null,"title": string,"updated_at"?: string,"url"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"creator_id"?: string,"description"?: string | null,"id"?: string,"image_path"?: string | null,"title"?: string,"updated_at"?: string,"url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "portfolio_items_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creator_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"profile_views": {
                  Row: {
                    "creator_id": string,"view_date": string,"visitor_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creator_id": string,"view_date"?: string,"visitor_hash": string
                  }
                  Update: {
                    "creator_id"?: string,"view_date"?: string,"visitor_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_views_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creator_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "account_type": Database["public"]['Enums']["account_type"],"country": string,"created_at": string,"currency": string,"date_of_birth": string,"first_name": string,"id": string,"last_name": string,"phone": string | null,"preferred_locale": string,"status": Database["public"]['Enums']["account_status"],"terms_accepted_at": string,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_type": Database["public"]['Enums']["account_type"],"country": string,"created_at"?: string,"currency"?: string,"date_of_birth": string,"first_name": string,"id": string,"last_name": string,"phone"?: string | null,"preferred_locale"?: string,"status"?: Database["public"]['Enums']["account_status"],"terms_accepted_at": string,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "account_type"?: Database["public"]['Enums']["account_type"],"country"?: string,"created_at"?: string,"currency"?: string,"date_of_birth"?: string,"first_name"?: string,"id"?: string,"last_name"?: string,"phone"?: string | null,"preferred_locale"?: string,"status"?: Database["public"]['Enums']["account_status"],"terms_accepted_at"?: string,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rate_limits": {
                  Row: {
                    "hits": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hits"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "hits"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"details": string | null,"evidence": string | null,"handled_by": string | null,"id": string,"reason": Database["public"]['Enums']["report_reason"],"reported_user_id": string | null,"reporter_id": string | null,"resolution_note": string | null,"status": Database["public"]['Enums']["report_status"],"target_id": string,"target_type": Database["public"]['Enums']["report_target"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string | null,"evidence"?: string | null,"handled_by"?: string | null,"id"?: string,"reason": Database["public"]['Enums']["report_reason"],"reported_user_id"?: string | null,"reporter_id"?: string | null,"resolution_note"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"target_id": string,"target_type": Database["public"]['Enums']["report_target"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"details"?: string | null,"evidence"?: string | null,"handled_by"?: string | null,"id"?: string,"reason"?: Database["public"]['Enums']["report_reason"],"reported_user_id"?: string | null,"reporter_id"?: string | null,"resolution_note"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"target_id"?: string,"target_type"?: Database["public"]['Enums']["report_target"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_handled_by_fkey"
      columns: ["handled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reported_user_id_fkey"
      columns: ["reported_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "comment": string | null,"created_at": string,"hidden": boolean,"id": string,"rating": number,"request_id": string,"reviewee_id": string,"reviewer_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"created_at"?: string,"hidden"?: boolean,"id"?: string,"rating": number,"request_id": string,"reviewee_id": string,"reviewer_id": string,"updated_at"?: string
                  }
                  Update: {
                    "comment"?: string | null,"created_at"?: string,"hidden"?: boolean,"id"?: string,"rating"?: number,"request_id"?: string,"reviewee_id"?: string,"reviewer_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_request_id_fkey"
      columns: ["request_id"]
isOneToOne: false
      referencedRelation: "collaboration_requests"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_reviewee_id_fkey"
      columns: ["reviewee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"social_accounts": {
                  Row: {
                    "avg_views": number | null,"created_at": string,"creator_id": string,"engagement_rate": number | null,"external_id": string | null,"followers": number | null,"handle": string,"id": string,"last_synced_at": string | null,"platform": Database["public"]['Enums']["social_platform"],"stats_updated_at": string | null,"updated_at": string,"url": string,"verification_status": Database["public"]['Enums']["verification_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "avg_views"?: number | null,"created_at"?: string,"creator_id": string,"engagement_rate"?: number | null,"external_id"?: string | null,"followers"?: number | null,"handle": string,"id"?: string,"last_synced_at"?: string | null,"platform": Database["public"]['Enums']["social_platform"],"stats_updated_at"?: string | null,"updated_at"?: string,"url": string,"verification_status"?: Database["public"]['Enums']["verification_status"]
                  }
                  Update: {
                    "avg_views"?: number | null,"created_at"?: string,"creator_id"?: string,"engagement_rate"?: number | null,"external_id"?: string | null,"followers"?: number | null,"handle"?: string,"id"?: string,"last_synced_at"?: string | null,"platform"?: Database["public"]['Enums']["social_platform"],"stats_updated_at"?: string | null,"updated_at"?: string,"url"?: string,"verification_status"?: Database["public"]['Enums']["verification_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "social_accounts_creator_id_fkey"
      columns: ["creator_id"]
isOneToOne: false
      referencedRelation: "creator_profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"social_connections": {
                  Row: {
                    "access_token_enc": string,"created_at": string,"expires_at": string | null,"refresh_token_enc": string | null,"scopes": (string)[],"social_account_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "access_token_enc": string,"created_at"?: string,"expires_at"?: string | null,"refresh_token_enc"?: string | null,"scopes"?: (string)[],"social_account_id": string,"updated_at"?: string
                  }
                  Update: {
                    "access_token_enc"?: string,"created_at"?: string,"expires_at"?: string | null,"refresh_token_enc"?: string | null,"scopes"?: (string)[],"social_account_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "social_connections_social_account_id_fkey"
      columns: ["social_account_id"]
isOneToOne: true
      referencedRelation: "social_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"stripe_events": {
                  Row: {
                    "created_at": string,"id": string,"type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"type": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"type"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "cancel_at_period_end": boolean,"created_at": string,"current_period_end": string | null,"last_event_at": string | null,"plan": Database["public"]['Enums']["plan_tier"],"source": string,"status": string,"stripe_customer_id": string | null,"stripe_price_id": string | null,"stripe_subscription_id": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_at_period_end"?: boolean,"created_at"?: string,"current_period_end"?: string | null,"last_event_at"?: string | null,"plan"?: Database["public"]['Enums']["plan_tier"],"source"?: string,"status"?: string,"stripe_customer_id"?: string | null,"stripe_price_id"?: string | null,"stripe_subscription_id"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "cancel_at_period_end"?: boolean,"created_at"?: string,"current_period_end"?: string | null,"last_event_at"?: string | null,"plan"?: Database["public"]['Enums']["plan_tier"],"source"?: string,"status"?: string,"stripe_customer_id"?: string | null,"stripe_price_id"?: string | null,"stripe_subscription_id"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"support_requests": {
                  Row: {
                    "created_at": string,"email": string,"id": string,"message": string,"name": string,"priority": boolean,"status": string,"topic": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"id"?: string,"message": string,"name": string,"priority"?: boolean,"status"?: string,"topic": string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"id"?: string,"message"?: string,"name"?: string,"priority"?: boolean,"status"?: string,"topic"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_requests_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_team_invitation":
{ Args: { "p_id": string }; Returns: undefined
                           },
"admin_list_users":
{ Args: { "p_moderation"?: Database["public"]['Enums']["moderation_status"],"p_page"?: number,"p_query"?: string,"p_status"?: Database["public"]['Enums']["account_status"],"p_type"?: Database["public"]['Enums']["account_type"] }; Returns: {
              "account_type": Database["public"]['Enums']["account_type"],"country": string,"created_at": string,"email": string,"first_name": string,"id": string,"is_admin": boolean,"is_demo": boolean,"is_published": boolean,"last_name": string,"moderation_status": Database["public"]['Enums']["moderation_status"],"plan": Database["public"]['Enums']["plan_tier"],"public_name": string,"report_count": number,"status": Database["public"]['Enums']["account_status"],"total_count": number,"username": string
            }[]
                           },
"admin_log":
{ Args: { "p_action": string,"p_metadata"?: Json,"p_target": string }; Returns: undefined
                           },
"admin_overview":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"admin_set_creator_moderation":
{ Args: { "p_reason": string,"p_status": Database["public"]['Enums']["moderation_status"],"p_user": string }; Returns: undefined
                           },
"admin_set_manual_plan":
{ Args: { "p_plan": Database["public"]['Enums']["plan_tier"],"p_until"?: string,"p_user": string }; Returns: undefined
                           },
"admin_set_review_hidden":
{ Args: { "p_hidden": boolean,"p_review": string }; Returns: undefined
                           },
"admin_set_user_status":
{ Args: { "p_reason": string,"p_status": Database["public"]['Enums']["account_status"],"p_user": string }; Returns: undefined
                           },
"admin_update_report":
{ Args: { "p_note"?: string,"p_report": string,"p_status": Database["public"]['Enums']["report_status"] }; Returns: undefined
                           },
"brand_proposal_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"consume_rate_limit":
{ Args: { "p_key": string,"p_max": number,"p_window_seconds": number }; Returns: boolean
                           },
"creator_reviews":
{ Args: { "p_creator": string }; Returns: {
              "comment": string,"company_name": string,"created_at": string,"id": string,"rating": number
            }[]
                           },
"creator_view_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"end_session":
{ Args: { "p_id": string }; Returns: undefined
                           },
"invite_team_member":
{ Args: { "p_email": string,"p_role": Database["public"]['Enums']["team_role"] }; Returns: undefined
                           },
"list_conversations":
{ Args: Record<PropertyKey, never>; Returns: {
              "blocked": boolean,"blocked_by_me": boolean,"id": string,"last_message": string,"last_message_at": string,"last_sender_id": string,"other_id": string,"other_image": string,"other_is_brand": boolean,"other_last_read_at": string,"other_name": string,"other_username": string,"unread": number
            }[]
                           },
"mark_conversation_read":
{ Args: { "p_conversation": string }; Returns: undefined
                           },
"my_sessions":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"id": string,"is_current": boolean,"last_seen_at": string,"user_agent": string
            }[]
                           },
"open_signup":
{ Args: { "p_email": string }; Returns: string
                           },
"platform_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"record_profile_view":
{ Args: { "p_creator": string,"p_visitor": string }; Returns: undefined
                           },
"respond_to_collaboration":
{ Args: { "p_action": string,"p_note"?: string,"p_request": string,"p_seen": string }; Returns: Database["public"]['Enums']["collaboration_status"]
                           },
"revise_collaboration":
{ Args: { "p_additional_info"?: string,"p_budget": number,"p_currency": string,"p_deadline": string,"p_deliverables": string,"p_description": string,"p_note"?: string,"p_request": string }; Returns: undefined
                           },
"save_recovery_codes":
{ Args: { "p_hashes": (string)[],"p_user": string }; Returns: undefined
                           },
"search_creators":
{ Args: { "p_category"?: string,"p_country"?: string,"p_currency"?: string,"p_language"?: string,"p_max_budget"?: number,"p_max_followers"?: number,"p_min_budget"?: number,"p_min_engagement"?: number,"p_min_followers"?: number,"p_min_views"?: number,"p_page"?: number,"p_page_size"?: number,"p_platform"?: Database["public"]['Enums']["social_platform"],"p_query"?: string,"p_sort"?: string,"p_verified_only"?: boolean }; Returns: {
              "avatar_path": string,"bio": string,"categories": (string)[],"country": string,"created_at": string,"currency": string,"display_name": string,"is_demo": boolean,"languages": (string)[],"price_max": number,"price_min": number,"socials": Json,"total_count": number,"user_id": string,"username": string
            }[]
                           },
"set_conversation_blocked":
{ Args: { "p_blocked": boolean,"p_conversation": string }; Returns: undefined
                           },
"start_conversation":
{ Args: { "p_body": string,"p_creator": string }; Returns: string
                           },
"submit_report":
{ Args: { "p_details"?: string,"p_reason": Database["public"]['Enums']["report_reason"],"p_target": string,"p_type": Database["public"]['Enums']["report_target"] }; Returns: undefined
                           },
"unread_message_count":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"use_recovery_code":
{ Args: { "p_hash": string,"p_user": string }; Returns: boolean
                           }
          }
          Enums: {
            "account_status": "active"|"suspended","account_type": "creator"|"brand","campaign_status": "draft"|"active"|"paused"|"completed"|"archived","collaboration_status": "pending"|"accepted"|"rejected"|"negotiation"|"cancelled"|"completed","contact_preference": "messages_and_proposals"|"proposals_only"|"closed","moderation_status": "visible"|"hidden","plan_tier": "free"|"pro"|"business","report_reason": "spam"|"scam"|"harassment"|"fraud"|"inappropriate"|"other","report_status": "open"|"reviewing"|"resolved"|"dismissed","report_target": "creator_profile"|"brand_profile"|"message"|"review","social_platform": "tiktok"|"instagram"|"youtube","team_role": "viewer"|"editor","team_status": "invited"|"active","verification_status": "not_verified"|"self_reported"|"connected"|"verified"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "account_status": ["active", "suspended"],"account_type": ["creator", "brand"],"campaign_status": ["draft", "active", "paused", "completed", "archived"],"collaboration_status": ["pending", "accepted", "rejected", "negotiation", "cancelled", "completed"],"contact_preference": ["messages_and_proposals", "proposals_only", "closed"],"moderation_status": ["visible", "hidden"],"plan_tier": ["free", "pro", "business"],"report_reason": ["spam", "scam", "harassment", "fraud", "inappropriate", "other"],"report_status": ["open", "reviewing", "resolved", "dismissed"],"report_target": ["creator_profile", "brand_profile", "message", "review"],"social_platform": ["tiktok", "instagram", "youtube"],"team_role": ["viewer", "editor"],"team_status": ["invited", "active"],"verification_status": ["not_verified", "self_reported", "connected", "verified"]
          }
        }
} as const
