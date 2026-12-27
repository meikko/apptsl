# Tesla 中国站端点及响应字段

从中国站端点页面加载的公开示例提取。共 129 条路径、133 个操作。下表的权限为页面元数据，组合条件和地区可用性需看对应正文。文末按操作列出接车与读取相关的 200 示例字段。示例类型只说明该样例的取值，null 和空数组无法推断具体类型。动态键及配置项只代表示例。

## [vehicle-endpoints](https://developer.tesla.cn/docs/fleet-api/endpoints/vehicle-endpoints)

|操作|页面列出的 scope|200 示例|
|---|---|---|
|GET /api/1/vehicles/{vin}/invitations|vehicle_device_data|有|
|POST /api/1/vehicles/{vin}/invitations|vehicle_cmds|未提取|
|POST /api/1/invitations/redeem|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/invitations/{id}/revoke|vehicle_cmds|有|
|GET /api/1/vehicles/{vin}|vehicle_device_data|有|
|GET /api/1/vehicles|vehicle_device_data|有|
|GET /api/1/vehicles/{vin}/drivers|vehicle_device_data|有|
|DELETE /api/1/vehicles/{vin}/drivers|vehicle_cmds|有|
|GET /api/1/vehicles/{vin}/mobile_enabled|vehicle_cmds|有|
|GET /api/1/vehicles/{vin}/nearby_charging_sites|vehicle_device_data|有|
|GET /api/1/vehicles/{vin}/recent_alerts|vehicle_device_data|有|
|GET /api/1/vehicles/{vin}/data_report|vehicle_device_data|有|
|POST /api/1/vehicles/{vin}/data_report|vehicle_device_data|有|
|GET /api/1/vehicles/{vin}/service_data|vehicle_device_data|有|
|GET /api/1/vehicles/{vin}/service_history|vehicle_device_data|有|
|GET /api/1/vehicles/{vin}/service_history/{service_visit_id}|vehicle_device_data|有|
|POST /api/1/vehicles/{vin}/signed_command|vehicle_cmds, vehicle_charging_cmds, vehicle_device_data|有|
|GET /api/1/vehicles/{vin}/vehicle_data|vehicle_device_data, vehicle_location|有|
|GET /api/1/vehicles/{vin}/vehicle_data_cached|vehicle_device_data|有|
|GET /api/1/vehicles/{vin}/release_notes|vehicle_device_data|有|
|POST /api/1/vehicles/{vin}/wake_up|vehicle_device_data|有|
|GET /api/1/vehicles/{vin}/fleet_telemetry_config|vehicle_device_data, vehicle_location|有|
|DELETE /api/1/vehicles/{vin}/fleet_telemetry_config|vehicle_device_data|有|
|GET /api/1/vehicles/{vin}/fleet_telemetry_errors|vehicle_device_data, vehicle_location|有|
|POST /api/1/vehicles/fleet_telemetry_config|vehicle_device_data, vehicle_location|有|
|POST /api/1/vehicles/fleet_telemetry_config_jws|vehicle_device_data, vehicle_location|有|
|POST /api/1/vehicles/fleet_status|vehicle_device_data|有|

## [partner-endpoints](https://developer.tesla.cn/docs/fleet-api/endpoints/partner-endpoints)

|操作|页面列出的 scope|200 示例|
|---|---|---|
|POST /api/1/partner_accounts||有|
|GET /api/1/partner_accounts/public_key|vehicle_device_data, vehicle_cmds|有|
|GET /api/1/partner_accounts/fleet_telemetry_errors|vehicle_device_data|有|
|GET /api/1/partner_accounts/fleet_telemetry_error_vins|vehicle_device_data|有|

## [charging-endpoints](https://developer.tesla.cn/docs/fleet-api/endpoints/charging-endpoints)

|操作|页面列出的 scope|200 示例|
|---|---|---|
|GET /api/1/dx/charging/history|vehicle_charging_cmds|有|
|GET /api/1/dx/charging/invoice/{id}|vehicle_charging_cmds|有|
|GET /api/1/dx/charging/sessions||有|

## [user-endpoints](https://developer.tesla.cn/docs/fleet-api/endpoints/user-endpoints)

|操作|页面列出的 scope|200 示例|
|---|---|---|
|GET /api/1/users/orders|vehicle_device_data|有|
|GET /api/1/users/me|user_data|有|
|GET /api/1/users/region|vehicle_device_data, vehicle_location, vehicle_charging_cmds, vehicle_cmds, energy_cmds, energy_device_data, user_data|有|

## [vehicle-management](https://developer.tesla.cn/docs/fleet-api/endpoints/vehicle-management)

|操作|页面列出的 scope|200 示例|
|---|---|---|
|GET /api/1/dx/vehicles/options|vehicle_device_data|有|
|POST /api/1/dx/enterprise/v1/{vin}/payer|enterprise_management|未提取|
|GET /api/1/dx/enterprise/v1/{vin}/roles|user_data, enterprise_management|有|
|POST /api/1/dx/vehicles/pricing|vehicle_pricing_info|有|
|GET /api/1/dx/vehicles/subscriptions/eligibility|vehicle_device_data|有|
|GET /api/1/dx/vehicles/upgrades/eligibility|vehicle_device_data|有|
|GET /api/1/dx/warranty/details|vehicle_device_data|有|
|GET /api/1/vehicles/{vin}/specs|vehicle_specs|有|

## [vehicle-commands](https://developer.tesla.cn/docs/fleet-api/endpoints/vehicle-commands)

|操作|页面列出的 scope|200 示例|
|---|---|---|
|POST /api/1/vehicles/{vin}/command/actuate_trunk|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/add_charge_schedule|vehicle_cmds, vehicle_charging_cmds|有|
|POST /api/1/vehicles/{vin}/command/add_precondition_schedule|vehicle_cmds, vehicle_charging_cmds|有|
|POST /api/1/vehicles/{vin}/command/adjust_volume|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/auto_conditioning_start|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/auto_conditioning_stop|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/cancel_software_update|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/charge_max_range|vehicle_cmds, vehicle_charging_cmds|有|
|POST /api/1/vehicles/{vin}/command/charge_port_door_close|vehicle_cmds, vehicle_charging_cmds|有|
|POST /api/1/vehicles/{vin}/command/charge_port_door_open|vehicle_cmds, vehicle_charging_cmds|有|
|POST /api/1/vehicles/{vin}/command/charge_standard|vehicle_cmds, vehicle_charging_cmds|有|
|POST /api/1/vehicles/{vin}/command/charge_start|vehicle_cmds, vehicle_charging_cmds|有|
|POST /api/1/vehicles/{vin}/command/charge_stop|vehicle_cmds, vehicle_charging_cmds|有|
|POST /api/1/vehicles/{vin}/command/clear_pin_to_drive_admin|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/door_lock|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/door_unlock|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/erase_user_data|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/flash_lights|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/guest_mode|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/honk_horn|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/media_next_fav|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/media_next_track|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/media_prev_fav|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/media_prev_track|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/media_toggle_playback|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/media_volume_down|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/media_volume_up|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/navigation_gps_request|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/navigation_request|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/navigation_sc_request|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/navigation_waypoints_request|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/parental_controls_activate|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/parental_controls_clear_pin_admin|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/parental_controls_deactivate|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/parental_controls_enable_setting|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/parental_controls_set_speed_limit|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/remote_auto_seat_climate_request|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/remote_auto_steering_wheel_heat_climate_request|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/remote_boombox|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/remote_seat_cooler_request|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/remote_seat_heater_request|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/remote_start_drive|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/remote_steering_wheel_heat_level_request|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/remote_steering_wheel_heater_request|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/remove_charge_schedule|vehicle_cmds, vehicle_charging_cmds|有|
|POST /api/1/vehicles/{vin}/command/remove_precondition_schedule|vehicle_cmds, vehicle_charging_cmds|有|
|POST /api/1/vehicles/{vin}/command/reset_pin_to_drive_pin|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/reset_valet_pin|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/schedule_software_update|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/set_bioweapon_mode|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/set_cabin_overheat_protection|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/set_charge_limit|vehicle_cmds, vehicle_charging_cmds|有|
|POST /api/1/vehicles/{vin}/command/set_charging_amps|vehicle_cmds, vehicle_charging_cmds|有|
|POST /api/1/vehicles/{vin}/command/set_climate_keeper_mode|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/set_cop_temp|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/set_pin_to_drive|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/set_preconditioning_max|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/set_scheduled_charging|vehicle_cmds, vehicle_charging_cmds|有|
|POST /api/1/vehicles/{vin}/command/set_scheduled_departure|vehicle_cmds, vehicle_charging_cmds|有|
|POST /api/1/vehicles/{vin}/command/set_sentry_mode|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/set_temps|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/set_valet_mode|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/set_vehicle_name|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/speed_limit_activate|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/speed_limit_clear_pin|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/speed_limit_clear_pin_admin|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/speed_limit_deactivate|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/speed_limit_set_limit|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/sun_roof_control|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/trigger_homelink|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/upcoming_calendar_entries|vehicle_cmds|有|
|POST /api/1/vehicles/{vin}/command/window_control|vehicle_cmds|有|

## [energy](https://developer.tesla.cn/docs/fleet-api/endpoints/energy)

|操作|页面列出的 scope|200 示例|
|---|---|---|
|POST /api/1/energy_sites/{energy_site_id}/backup|energy_cmds|有|
|POST /api/1/energy_sites/{energy_site_id}/off_grid_vehicle_charging_reserve|energy_cmds|有|
|POST /api/1/energy_sites/{energy_site_id}/operation|energy_cmds|有|
|POST /api/1/energy_sites/{energy_site_id}/storm_mode|energy_cmds|有|
|POST /api/1/energy_sites/{energy_site_id}/grid_import_export|energy_cmds|有|
|POST /api/1/energy_sites/{energy_site_id}/time_of_use_settings|energy_cmds|有|
|GET /api/1/energy_sites/{energy_site_id}/live_status|energy_device_data|有|
|GET /api/1/energy_sites/{energy_site_id}/site_info|energy_device_data|有|
|GET /api/1/energy_sites/{energy_site_id}/site_status|energy_device_data|有|
|GET /api/1/energy_sites/{energy_site_id}/backup_time_remaining|energy_device_data|有|
|GET /api/1/energy_sites/{energy_site_id}/charger_live_status|energy_device_data|有|
|GET /api/1/energy_sites/{energy_site_id}/tariff_rate|energy_device_data|有|
|GET /api/1/energy_sites/{energy_site_id}/calendar_history?kind=backup&|energy_device_data|有|
|GET /api/1/energy_sites/{energy_site_id}/calendar_history?kind=energy&|energy_device_data|有|
|GET /api/1/energy_sites/{energy_site_id}/telemetry_history?kind=charge&|energy_device_data|有|
|GET /api/1/products|vehicle_device_data, energy_device_data|有|

## 接入和读取示例字段

### GET /api/1/vehicles/{vin}

|JSON 路径|样例类型|
|---|---|
|response.id|number|
|response.vehicle_id|number|
|response.vin|string|
|response.color|null|
|response.access_type|string|
|response.display_name|string|
|response.option_codes|string|
|response.granular_access.hide_private|boolean|
|response.tokens[]|string|
|response.state|string|
|response.in_service|boolean|
|response.id_s|string|
|response.calendar_enabled|boolean|
|response.api_version|null|
|response.backseat_token|null|
|response.backseat_token_updated_at|null|

### GET /api/1/vehicles

|JSON 路径|样例类型|
|---|---|
|response[].id|number|
|response[].vehicle_id|number|
|response[].vin|string|
|response[].color|null|
|response[].access_type|string|
|response[].display_name|string|
|response[].option_codes|string|
|response[].granular_access.hide_private|boolean|
|response[].tokens[]|string|
|response[].state|string|
|response[].in_service|boolean|
|response[].id_s|string|
|response[].calendar_enabled|boolean|
|response[].api_version|null|
|response[].backseat_token|null|
|response[].backseat_token_updated_at|null|
|pagination.previous|null|
|pagination.next|null|
|pagination.current|number|
|pagination.per_page|number|
|pagination.count|number|
|pagination.pages|number|
|count|number|

### GET /api/1/vehicles/{vin}/vehicle_data

|JSON 路径|样例类型|
|---|---|
|response.id|number|
|response.user_id|number|
|response.vehicle_id|number|
|response.vin|string|
|response.color|null|
|response.access_type|string|
|response.granular_access.hide_private|boolean|
|response.tokens[]|string|
|response.state|string|
|response.in_service|boolean|
|response.id_s|string|
|response.calendar_enabled|boolean|
|response.api_version|number|
|response.backseat_token|null|
|response.backseat_token_updated_at|null|
|response.charge_state.battery_heater_on|boolean|
|response.charge_state.battery_level|number|
|response.charge_state.battery_range|number|
|response.charge_state.charge_amps|number|
|response.charge_state.charge_current_request|number|
|response.charge_state.charge_current_request_max|number|
|response.charge_state.charge_enable_request|boolean|
|response.charge_state.charge_energy_added|number|
|response.charge_state.charge_limit_soc|number|
|response.charge_state.charge_limit_soc_max|number|
|response.charge_state.charge_limit_soc_min|number|
|response.charge_state.charge_limit_soc_std|number|
|response.charge_state.charge_miles_added_ideal|number|
|response.charge_state.charge_miles_added_rated|number|
|response.charge_state.charge_port_cold_weather_mode|boolean|
|response.charge_state.charge_port_color|string|
|response.charge_state.charge_port_door_open|boolean|
|response.charge_state.charge_port_latch|string|
|response.charge_state.charge_rate|number|
|response.charge_state.charger_actual_current|number|
|response.charge_state.charger_phases|null|
|response.charge_state.charger_pilot_current|number|
|response.charge_state.charger_power|number|
|response.charge_state.charger_voltage|number|
|response.charge_state.charging_state|string|
|response.charge_state.conn_charge_cable|string|
|response.charge_state.est_battery_range|number|
|response.charge_state.fast_charger_brand|string|
|response.charge_state.fast_charger_present|boolean|
|response.charge_state.fast_charger_type|string|
|response.charge_state.ideal_battery_range|number|
|response.charge_state.managed_charging_active|boolean|
|response.charge_state.managed_charging_start_time|null|
|response.charge_state.managed_charging_user_canceled|boolean|
|response.charge_state.max_range_charge_counter|number|
|response.charge_state.minutes_to_full_charge|number|
|response.charge_state.not_enough_power_to_heat|null|
|response.charge_state.off_peak_charging_enabled|boolean|
|response.charge_state.off_peak_charging_times|string|
|response.charge_state.off_peak_hours_end_time|number|
|response.charge_state.preconditioning_enabled|boolean|
|response.charge_state.preconditioning_times|string|
|response.charge_state.scheduled_charging_mode|string|
|response.charge_state.scheduled_charging_pending|boolean|
|response.charge_state.scheduled_charging_start_time|null|
|response.charge_state.scheduled_departure_time|number|
|response.charge_state.scheduled_departure_time_minutes|number|
|response.charge_state.supercharger_session_trip_planner|boolean|
|response.charge_state.time_to_full_charge|number|
|response.charge_state.timestamp|number|
|response.charge_state.trip_charging|boolean|
|response.charge_state.usable_battery_level|number|
|response.charge_state.user_charge_enable_request|null|
|response.climate_state.allow_cabin_overheat_protection|boolean|
|response.climate_state.auto_seat_climate_left|boolean|
|response.climate_state.auto_seat_climate_right|boolean|
|response.climate_state.auto_steering_wheel_heat|boolean|
|response.climate_state.battery_heater|boolean|
|response.climate_state.battery_heater_no_power|null|
|response.climate_state.bioweapon_mode|boolean|
|response.climate_state.cabin_overheat_protection|string|
|response.climate_state.cabin_overheat_protection_actively_cooling|boolean|
|response.climate_state.climate_keeper_mode|string|
|response.climate_state.cop_activation_temperature|string|
|response.climate_state.defrost_mode|number|
|response.climate_state.driver_temp_setting|number|
|response.climate_state.fan_status|number|
|response.climate_state.hvac_auto_request|string|
|response.climate_state.inside_temp|number|
|response.climate_state.is_auto_conditioning_on|boolean|
|response.climate_state.is_climate_on|boolean|
|response.climate_state.is_front_defroster_on|boolean|
|response.climate_state.is_preconditioning|boolean|
|response.climate_state.is_rear_defroster_on|boolean|
|response.climate_state.left_temp_direction|number|
|response.climate_state.max_avail_temp|number|
|response.climate_state.min_avail_temp|number|
|response.climate_state.outside_temp|number|
|response.climate_state.passenger_temp_setting|number|
|response.climate_state.remote_heater_control_enabled|boolean|
|response.climate_state.right_temp_direction|number|
|response.climate_state.seat_heater_left|number|
|response.climate_state.seat_heater_rear_center|number|
|response.climate_state.seat_heater_rear_left|number|
|response.climate_state.seat_heater_rear_right|number|
|response.climate_state.seat_heater_right|number|
|response.climate_state.side_mirror_heaters|boolean|
|response.climate_state.steering_wheel_heat_level|number|
|response.climate_state.steering_wheel_heater|boolean|
|response.climate_state.supports_fan_only_cabin_overheat_protection|boolean|
|response.climate_state.timestamp|number|
|response.climate_state.wiper_blade_heater|boolean|
|response.drive_state.active_route_latitude|number|
|response.drive_state.active_route_longitude|number|
|response.drive_state.active_route_traffic_minutes_delay|number|
|response.drive_state.gps_as_of|number|
|response.drive_state.heading|number|
|response.drive_state.latitude|number|
|response.drive_state.longitude|number|
|response.drive_state.native_latitude|number|
|response.drive_state.native_location_supported|number|
|response.drive_state.native_longitude|number|
|response.drive_state.native_type|string|
|response.drive_state.power|number|
|response.drive_state.shift_state|null|
|response.drive_state.speed|null|
|response.drive_state.timestamp|number|
|response.gui_settings.gui_24_hour_time|boolean|
|response.gui_settings.gui_charge_rate_units|string|
|response.gui_settings.gui_distance_units|string|
|response.gui_settings.gui_range_display|string|
|response.gui_settings.gui_temperature_units|string|
|response.gui_settings.gui_tirepressure_units|string|
|response.gui_settings.show_range_units|boolean|
|response.gui_settings.timestamp|number|
|response.vehicle_config.aux_park_lamps|string|
|response.vehicle_config.badge_version|number|
|response.vehicle_config.can_accept_navigation_requests|boolean|
|response.vehicle_config.can_actuate_trunks|boolean|
|response.vehicle_config.car_special_type|string|
|response.vehicle_config.car_type|string|
|response.vehicle_config.charge_port_type|string|
|response.vehicle_config.cop_user_set_temp_supported|boolean|
|response.vehicle_config.dashcam_clip_save_supported|boolean|
|response.vehicle_config.default_charge_to_max|boolean|
|response.vehicle_config.driver_assist|string|
|response.vehicle_config.ece_restrictions|boolean|
|response.vehicle_config.efficiency_package|string|
|response.vehicle_config.eu_vehicle|boolean|
|response.vehicle_config.exterior_color|string|
|response.vehicle_config.exterior_trim|string|
|response.vehicle_config.exterior_trim_override|string|
|response.vehicle_config.has_air_suspension|boolean|
|response.vehicle_config.has_ludicrous_mode|boolean|
|response.vehicle_config.has_seat_cooling|boolean|
|response.vehicle_config.headlamp_type|string|
|response.vehicle_config.interior_trim_type|string|
|response.vehicle_config.key_version|number|
|response.vehicle_config.motorized_charge_port|boolean|
|response.vehicle_config.paint_color_override|string|
|response.vehicle_config.performance_package|string|
|response.vehicle_config.plg|boolean|
|response.vehicle_config.pws|boolean|
|response.vehicle_config.rear_drive_unit|string|
|response.vehicle_config.rear_seat_heaters|number|
|response.vehicle_config.rear_seat_type|number|
|response.vehicle_config.rhd|boolean|
|response.vehicle_config.roof_color|string|
|response.vehicle_config.seat_type|null|
|response.vehicle_config.spoiler_type|string|
|response.vehicle_config.sun_roof_installed|null|
|response.vehicle_config.supports_qr_pairing|boolean|
|response.vehicle_config.third_row_seats|string|
|response.vehicle_config.timestamp|number|
|response.vehicle_config.trim_badging|string|
|response.vehicle_config.use_range_badging|boolean|
|response.vehicle_config.utc_offset|number|
|response.vehicle_config.webcam_selfie_supported|boolean|
|response.vehicle_config.webcam_supported|boolean|
|response.vehicle_config.wheel_type|string|
|response.vehicle_state.api_version|number|
|response.vehicle_state.autopark_state_v3|string|
|response.vehicle_state.autopark_style|string|
|response.vehicle_state.calendar_supported|boolean|
|response.vehicle_state.car_version|string|
|response.vehicle_state.center_display_state|number|
|response.vehicle_state.dashcam_clip_save_available|boolean|
|response.vehicle_state.dashcam_state|string|
|response.vehicle_state.df|number|
|response.vehicle_state.dr|number|
|response.vehicle_state.fd_window|number|
|response.vehicle_state.feature_bitmask|string|
|response.vehicle_state.fp_window|number|
|response.vehicle_state.ft|number|
|response.vehicle_state.homelink_device_count|number|
|response.vehicle_state.homelink_nearby|boolean|
|response.vehicle_state.is_user_present|boolean|
|response.vehicle_state.last_autopark_error|string|
|response.vehicle_state.locked|boolean|
|response.vehicle_state.media_info.a2dp_source_name|string|
|response.vehicle_state.media_info.audio_volume|number|
|response.vehicle_state.media_info.audio_volume_increment|number|
|response.vehicle_state.media_info.audio_volume_max|number|
|response.vehicle_state.media_info.media_playback_status|string|
|response.vehicle_state.media_info.now_playing_album|string|
|response.vehicle_state.media_info.now_playing_artist|string|
|response.vehicle_state.media_info.now_playing_duration|number|
|response.vehicle_state.media_info.now_playing_elapsed|number|
|response.vehicle_state.media_info.now_playing_source|string|
|response.vehicle_state.media_info.now_playing_station|string|
|response.vehicle_state.media_info.now_playing_title|string|
|response.vehicle_state.media_state.remote_control_enabled|boolean|
|response.vehicle_state.notifications_supported|boolean|
|response.vehicle_state.odometer|number|
|response.vehicle_state.parsed_calendar_supported|boolean|
|response.vehicle_state.pf|number|
|response.vehicle_state.pr|number|
|response.vehicle_state.rd_window|number|
|response.vehicle_state.remote_start|boolean|
|response.vehicle_state.remote_start_enabled|boolean|
|response.vehicle_state.remote_start_supported|boolean|
|response.vehicle_state.rp_window|number|
|response.vehicle_state.rt|number|
|response.vehicle_state.santa_mode|number|
|response.vehicle_state.sentry_mode|boolean|
|response.vehicle_state.sentry_mode_available|boolean|
|response.vehicle_state.service_mode|boolean|
|response.vehicle_state.service_mode_plus|boolean|
|response.vehicle_state.smart_summon_available|boolean|
|response.vehicle_state.software_update.download_perc|number|
|response.vehicle_state.software_update.expected_duration_sec|number|
|response.vehicle_state.software_update.install_perc|number|
|response.vehicle_state.software_update.status|string|
|response.vehicle_state.software_update.version|string|
|response.vehicle_state.speed_limit_mode.active|boolean|
|response.vehicle_state.speed_limit_mode.current_limit_mph|number|
|response.vehicle_state.speed_limit_mode.max_limit_mph|number|
|response.vehicle_state.speed_limit_mode.min_limit_mph|number|
|response.vehicle_state.speed_limit_mode.pin_code_set|boolean|
|response.vehicle_state.summon_standby_mode_enabled|boolean|
|response.vehicle_state.timestamp|number|
|response.vehicle_state.tpms_hard_warning_fl|boolean|
|response.vehicle_state.tpms_hard_warning_fr|boolean|
|response.vehicle_state.tpms_hard_warning_rl|boolean|
|response.vehicle_state.tpms_hard_warning_rr|boolean|
|response.vehicle_state.tpms_last_seen_pressure_time_fl|number|
|response.vehicle_state.tpms_last_seen_pressure_time_fr|number|
|response.vehicle_state.tpms_last_seen_pressure_time_rl|number|
|response.vehicle_state.tpms_last_seen_pressure_time_rr|number|
|response.vehicle_state.tpms_pressure_fl|number|
|response.vehicle_state.tpms_pressure_fr|number|
|response.vehicle_state.tpms_pressure_rl|number|
|response.vehicle_state.tpms_pressure_rr|number|
|response.vehicle_state.tpms_rcp_front_value|number|
|response.vehicle_state.tpms_rcp_rear_value|number|
|response.vehicle_state.tpms_soft_warning_fl|boolean|
|response.vehicle_state.tpms_soft_warning_fr|boolean|
|response.vehicle_state.tpms_soft_warning_rl|boolean|
|response.vehicle_state.tpms_soft_warning_rr|boolean|
|response.vehicle_state.valet_mode|boolean|
|response.vehicle_state.valet_pin_needed|boolean|
|response.vehicle_state.vehicle_name|string|
|response.vehicle_state.vehicle_self_test_progress|number|
|response.vehicle_state.vehicle_self_test_requested|boolean|
|response.vehicle_state.webcam_available|boolean|

### GET /api/1/vehicles/{vin}/vehicle_data_cached

|JSON 路径|样例类型|
|---|---|
|response.charge_state.charging_state|string|
|response.charge_state.battery_level|number|
|response.charge_state.usable_battery_level|number|
|response.charge_state.battery_range|number|
|response.charge_state.ideal_battery_range|number|
|response.charge_state.charge_limit_soc|number|
|response.charge_state.charge_limit_soc_std|number|
|response.charge_state.charge_limit_soc_min|number|
|response.charge_state.charge_limit_soc_max|number|
|response.charge_state.charge_port_door_open|boolean|
|response.charge_state.charge_port_latch|string|
|response.charge_state.conn_charge_cable|string|
|response.charge_state.fast_charger_present|boolean|
|response.charge_state.fast_charger_type|string|
|response.charge_state.charger_power|number|
|response.charge_state.charger_voltage|number|
|response.charge_state.charger_actual_current|number|
|response.charge_state.charger_pilot_current|number|
|response.charge_state.charge_rate|number|
|response.charge_state.charge_energy_added|number|
|response.charge_state.charge_miles_added_rated|number|
|response.charge_state.minutes_to_full_charge|null|
|response.charge_state.time_to_full_charge|null|
|response.charge_state.charge_amps|number|
|response.charge_state.charge_current_request|number|
|response.charge_state.charge_current_request_max|number|
|response.charge_state.scheduled_charging_mode|string|
|response.charge_state.scheduled_charging_start_time|null|
|response.charge_state.timestamp|number|
|response.climate_state.inside_temp|number|
|response.climate_state.outside_temp|number|
|response.climate_state.driver_temp_setting|number|
|response.climate_state.passenger_temp_setting|number|
|response.climate_state.is_climate_on|boolean|
|response.climate_state.is_auto_conditioning_on|boolean|
|response.climate_state.is_preconditioning|boolean|
|response.climate_state.fan_status|number|
|response.climate_state.is_front_defroster_on|boolean|
|response.climate_state.is_rear_defroster_on|boolean|
|response.climate_state.climate_keeper_mode|string|
|response.climate_state.cabin_overheat_protection|string|
|response.climate_state.timestamp|number|
|response.climate_state.seat_heater_left|number|
|response.climate_state.seat_heater_right|number|
|response.climate_state.seat_heater_rear_left|number|
|response.climate_state.seat_heater_rear_right|number|
|response.gui_settings.gui_distance_units|string|
|response.gui_settings.gui_temperature_units|string|
|response.gui_settings.gui_charge_rate_units|string|
|response.gui_settings.gui_24_hour_time|boolean|
|response.gui_settings.gui_range_display|string|
|response.gui_settings.show_range_units|boolean|
|response.gui_settings.gui_tirepressure_units|string|
|response.gui_settings.timestamp|number|
|response.vehicle_state.vehicle_name|string|
|response.vehicle_state.car_version|string|
|response.vehicle_state.software_update.status|string|
|response.vehicle_state.software_update.version|string|
|response.vehicle_state.software_update.download_perc|number|
|response.vehicle_state.software_update.install_perc|number|
|response.vehicle_state.software_update.expected_duration_sec|number|
|response.vehicle_state.timestamp|number|
|response.vehicle_state.tpms_pressure_fl|number|
|response.vehicle_state.tpms_hard_warning_fl|boolean|
|response.vehicle_state.tpms_soft_warning_fl|boolean|
|response.vehicle_state.tpms_pressure_fr|number|
|response.vehicle_state.tpms_hard_warning_fr|boolean|
|response.vehicle_state.tpms_soft_warning_fr|boolean|
|response.vehicle_state.tpms_pressure_rl|number|
|response.vehicle_state.tpms_hard_warning_rl|boolean|
|response.vehicle_state.tpms_soft_warning_rl|boolean|
|response.vehicle_state.tpms_pressure_rr|number|
|response.vehicle_state.tpms_hard_warning_rr|boolean|
|response.vehicle_state.tpms_soft_warning_rr|boolean|
|response.vehicle_state.locked|boolean|
|response.vehicle_state.is_user_present|boolean|
|response.vehicle_state.valet_mode|boolean|
|response.vehicle_state.remote_start|boolean|
|response.vehicle_state.df|number|
|response.vehicle_state.pf|number|
|response.vehicle_state.dr|number|
|response.vehicle_state.pr|number|
|response.vehicle_state.ft|number|
|response.vehicle_state.rt|number|
|response.vehicle_state.sentry_mode|boolean|

### GET /api/1/vehicles/{vin}/fleet_telemetry_config

|JSON 路径|样例类型|
|---|---|
|response.synced|boolean|
|response.config.hostname|string|
|response.config.ca|string|
|response.config.port|number|
|response.config.fields.Location.interval_seconds|number|
|response.config.fields.Location.include_fields[]|string|
|response.config.fields.BmsFullchargecomplete.interval_seconds|number|
|response.config.fields.BmsFullchargecomplete.resend_interval_seconds|number|
|response.config.fields.ChargerVoltage.interval_seconds|number|
|response.config.fields.ChargerVoltage.minimum_delta|number|
|response.config.alert_types[]|string|
|response.limit_reached|boolean|
|response.key_paired|boolean|

### DELETE /api/1/vehicles/{vin}/fleet_telemetry_config

|JSON 路径|样例类型|
|---|---|
|response.updated_vehicles|number|

### GET /api/1/vehicles/{vin}/fleet_telemetry_errors

|JSON 路径|样例类型|
|---|---|
|response.fleet_telemetry_errors[].name|string|
|response.fleet_telemetry_errors[].error|string|
|response.fleet_telemetry_errors[].vin|string|

### POST /api/1/vehicles/fleet_telemetry_config

|JSON 路径|样例类型|
|---|---|
|response.updated_vehicles|number|
|response.skipped_vehicles.missing_key|[]|
|response.skipped_vehicles.unsupported_hardware[]|string|
|response.skipped_vehicles.unsupported_firmware[]|string|
|response.skipped_vehicles.max_configs|[]|

### POST /api/1/vehicles/fleet_telemetry_config_jws

|JSON 路径|样例类型|
|---|---|
|response.updated_vehicles|number|
|response.skipped_vehicles.missing_key|[]|
|response.skipped_vehicles.unsupported_hardware[]|string|
|response.skipped_vehicles.unsupported_firmware[]|string|
|response.skipped_vehicles.max_configs|[]|

### POST /api/1/vehicles/fleet_status

|JSON 路径|样例类型|
|---|---|
|response.key_paired_vins|[]|
|response.unpaired_vins[]|string|
|response.vehicle_info.{vin}.firmware_version|string|
|response.vehicle_info.{vin}.vehicle_command_protocol_required|boolean|
|response.vehicle_info.{vin}.discounted_device_data|boolean|
|response.vehicle_info.{vin}.fleet_telemetry_version|string|
|response.vehicle_info.{vin}.total_number_of_keys|number|

### POST /api/1/partner_accounts

|JSON 路径|样例类型|
|---|---|
|response.client_id|string|
|response.name|string|
|response.description|string|
|response.domain|string|
|response.ca|null|
|response.created_at|string|
|response.updated_at|string|
|response.enterprise_tier|string|
|response.account_id|string|
|response.issuer|null|
|response.csr|null|
|response.csr_updated_at|null|
|response.public_key|string|
|response.public_key_hash|string|

### GET /api/1/partner_accounts/public_key

|JSON 路径|样例类型|
|---|---|
|response.public_key|string|
|response.name|string|

### GET /api/1/partner_accounts/fleet_telemetry_errors

|JSON 路径|样例类型|
|---|---|
|response.fleet_telemetry_errors[].name|string|
|response.fleet_telemetry_errors[].error|string|
|response.fleet_telemetry_errors[].vin|string|

### GET /api/1/partner_accounts/fleet_telemetry_error_vins

|JSON 路径|样例类型|
|---|---|
|response.fleet_telemetry_error_vins[]|string|
