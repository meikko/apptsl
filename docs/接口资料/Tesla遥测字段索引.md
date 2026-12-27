# Tesla 车辆遥测字段索引

[中国站可用数据](https://developer.tesla.cn/docs/fleet-api/fleet-telemetry/available-data) 与 [官方 Field 枚举](https://github.com/teslamotors/fleet-telemetry/blob/fed2634bcbc4003b614195043deefe4858cf8c4d/protos/vehicle_data.proto) 按名称匹配。共 261 项，其中 124 项列出快照映射。编号为枚举值。类型按网页记录，解码以协议 Value 为准。空白表示官网未列对应路径。字段是否上报仍受权限、车辆、固件及配置影响。

|信号|枚举值|分类|网页类型|vehicle_data 中 response 下的路径|
|---|---:|---|---|---|
|ACChargingEnergyIn|36|Charging|real||
|ACChargingPower|37|Charging|real|charge_state.charger_power|
|AccessoryRail|272|Vehicle State|boolean||
|AutoSeatClimateLeft|92|Climate|boolean|climate_state.auto_seat_climate_left|
|AutoSeatClimateRight|93|Climate|boolean|climate_state.auto_seat_climate_right|
|AutomaticBlindSpotCamera|127|Safety|boolean||
|AutomaticEmergencyBrakingOff|133|Safety|boolean||
|AutomaticEmergencyBrakingState|274|Safety|AutomaticEmergencyBrakingStateValue enum||
|BMSState|160|Charging|BMSStateValue enum||
|BatteryHeaterOn|55|Charging|boolean|climate_state.battery_heater_on|
|BatteryLevel|42|Charging|real|charge_state.battery_level|
|BlindSpotCollisionWarningChime|128|Safety|boolean||
|BmsFullchargecomplete|3|Charging|boolean||
|BrakePedal|13|Driving|boolean||
|BrakePedalPos|106|Driving|real||
|BrickSocMinPercent|262|Charging|real||
|BrickVoltageMax|25|Charging|real||
|BrickVoltageMin|27|Charging|real||
|Cabin12vPortKeepOn|270|Vehicle State|CabinPortKeepOnState enum||
|Cabin48vPortKeepOn|271|Vehicle State|CabinPortKeepOnState enum||
|CabinOverheatProtectionMode|180|Climate|CabinOverheatProtectionModeState enum|climate_state.cabin_overheat_protection|
|CabinOverheatProtectionTemperatureLimit|181|Climate|ClimateOverheatProtectionTempLimit enum|climate_state.cop_activation_temperature|
|CarType|113|Vehicle Configuration|enum|vehicle_config.car_type|
|CenterDisplay|182|Vehicle State|DisplayState enum|vehicle_state.center_display_state|
|ChargeAmps|49|Charging|real|charge_state.charger_actual_current|
|ChargeCurrentRequest|53|Charging|integer|charge_state.charge_current_request|
|ChargeCurrentRequestMax|54|Charging|integer|charge_state.charge_current_request_max|
|ChargeEnableRequest|50|Charging|boolean|charge_state.charge_enable_request|
|ChargeLimitSoc|38|Charging|integer|charge_state.charge_limit_soc|
|ChargePort|117|Charging|ChargePortValue enum|vehicle_config.charge_port_type|
|ChargePortColdWeatherMode|52|Charging|boolean|charge_state.charge_port_cold_weather_mode|
|ChargePortDoorOpen|183|Charging|boolean|charge_state.charge_port_door_open|
|ChargePortLatch|118|Charging|ChargePortLatchValue enum|charge_state.charge_port_latch|
|ChargeRateMilePerHour|256|Charging|real|charge_state.charge_rate|
|ChargeState|2|Charging|string||
|ChargerPhases|51|Charging|integer|charge_state.charger_phases|
|ChargerVoltage|184|Charging|real|charge_state.charger_voltage|
|ChargingCableType|185|Charging|CableType enum|charge_state.conn_charge_cable|
|ClimateKeeperMode|186|Climate|ClimateKeeperModeState enum|climate_state.climate_keeper_mode|
|ClimateSeatCoolingFrontLeft|237|Climate|integer|climate_state.seat_fan_front_left|
|ClimateSeatCoolingFrontRight|238|Climate|integer|climate_state.seat_fan_front_right|
|CruiseFollowDistance|126|Safety|FollowDistance enum||
|CruiseSetSpeed|101|Driving|real||
|CurrentLimitMph|67|Vehicle State|real|vehicle_state.speed_limit_mode.current_limit_mph|
|DCChargingEnergyIn|34|Charging|real|charge_state.charge_energy_added|
|DCChargingPower|35|Charging|real|charge_state.charger_power|
|DCDCEnable|9|Charging|boolean||
|DefrostForPreconditioning|187|Climate|boolean||
|DefrostMode|188|Climate|DefrostModeState enum|climate_state.defrost_mode|
|DestinationLocation|112|Location|Location|drive_state.active_route_latitude, drive_state.active_route_longitude|
|DestinationName|163|Location|string|drive_state.active_route_destination|
|DetailedChargeState|179|Charging|DetailedChargeStateValue enum||
|DiAxleSpeedF|141|Powertrain|real||
|DiAxleSpeedR|16|Powertrain|real||
|DiAxleSpeedREL|142|Powertrain|real||
|DiAxleSpeedRER|143|Powertrain|real||
|DiHeatsinkTF|138|Powertrain|real||
|DiHeatsinkTR|15|Powertrain|real||
|DiHeatsinkTREL|139|Powertrain|real||
|DiHeatsinkTRER|140|Powertrain|real||
|DiInverterTF|165|Powertrain|real||
|DiInverterTR|164|Powertrain|real||
|DiInverterTREL|166|Powertrain|real||
|DiInverterTRER|167|Powertrain|real||
|DiMotorCurrentF|155|Powertrain|real||
|DiMotorCurrentR|20|Powertrain|real||
|DiMotorCurrentREL|156|Powertrain|real||
|DiMotorCurrentRER|157|Powertrain|real||
|DiSlaveTorqueCmd|144|Powertrain|real||
|DiStateF|135|Powertrain|DriveInverterState enum||
|DiStateR|14|Powertrain|DriveInverterState enum||
|DiStateREL|136|Powertrain|DriveInverterState enum||
|DiStateRER|137|Powertrain|DriveInverterState enum||
|DiStatorTempF|149|Powertrain|real||
|DiStatorTempR|18|Powertrain|real||
|DiStatorTempREL|150|Powertrain|real||
|DiStatorTempRER|151|Powertrain|real||
|DiTorqueActualF|146|Powertrain|real||
|DiTorqueActualR|145|Powertrain|real||
|DiTorqueActualREL|147|Powertrain|real||
|DiTorqueActualRER|148|Powertrain|real||
|DiTorquemotor|17|Powertrain|real||
|DiVBatF|152|Powertrain|real||
|DiVBatR|19|Powertrain|real||
|DiVBatREL|153|Powertrain|real||
|DiVBatRER|154|Powertrain|real||
|DoorState|58|Vehicle State|Doors enum|vehicle_state.df, vehicle_state.dr, vehicle_state.pf, vehicle_state.pr, vehicle_state.ft, vehicle_state.rt|
|DriveRail|1|Driving|boolean||
|DriverSeatBelt|94|Safety|boolean||
|DriverSeatOccupied|96|Vehicle State|boolean||
|EfficiencyPackage|189|Vehicle Configuration|string|vehicle_config.efficiency_package|
|EmergencyLaneDepartureAvoidance|132|Safety|boolean||
|EnergyRemaining|158|Charging|real||
|EstBatteryRange|40|Charging|real|charge_state.est_battery_range|
|EstimatedHoursToChargeTermination|190|Charging|real||
|EuropeVehicle|191|Vehicle Configuration|boolean|vehicle_config.eu_vehicle|
|ExpectedEnergyPercentAtTripArrival|192|Charging|integer|drive_state.active_route_energy_at_arrival|
|ExteriorColor|115|Vehicle Configuration|string|vehicle_config.exterior_color|
|FastChargerPresent|39|Charging|boolean|charge_state.fast_charger_present|
|FastChargerType|193|Charging|FastCharger enum|charge_state.fast_charger_type|
|FdWindow|60|Vehicle State|WindowState enum|vehicle_state.fd_window|
|ForwardCollisionWarning|130|Safety|ForwardCollisionSensitivity enum||
|FpWindow|61|Vehicle State|WindowState enum|vehicle_state.fp_window|
|Gear|10|Driving|ShiftState enum|drive_state.shift_state|
|GpsAccuracyMeters|260|Location|real||
|GpsHeading|23|Location|real|drive_state.heading|
|GpsState|22|Location|boolean||
|GradeEstimatePercent|264|Driving|real||
|GuestModeEnabled|123|Vehicle State|boolean||
|GuestModeMobileAccessState|161|Vehicle State|GuestModeMobileAccess enum||
|HomelinkDeviceCount|194|Vehicle State|integer|vehicle_state.homelink_nearby|
|HomelinkNearby|195|Vehicle State|boolean|vehicle_state.homelink_device_count|
|HvacACEnabled|196|Climate|boolean||
|HvacAutoMode|197|Climate|HvacAutoModeState enum|climate_state.hvac_auto_request|
|HvacFanSpeed|198|Climate|integer||
|HvacFanStatus|199|Climate|integer|climate_state.fan_status|
|HvacLeftTemperatureRequest|200|Climate|real|climate_state.driver_temp_setting, climate_state.passenger_temp_setting|
|HvacPower|201|Climate|HvacPowerState enum|climate_state.is_climate_on|
|HvacRightTemperatureRequest|202|Climate|real|climate_state.driver_temp_setting, climate_state.passenger_temp_setting|
|HvacSteeringWheelHeatAuto|203|Climate|boolean|climate_state.auto_steering_wheel_heat|
|HvacSteeringWheelHeatLevel|204|Climate|integer|climate_state.steering_wheel_heat_level|
|Hvil|33|Powertrain|HvilStatus enum||
|IdealBatteryRange|41|Charging|real||
|InsideTemp|85|Climate|real|climate_state.inside_temp|
|IsolationResistance|11|Service|real||
|LaneDepartureAvoidance|131|Safety|LaneAssistLevel enum||
|LateralAcceleration|98|Driving|real||
|LifetimeDcChargeEnergyKwh|276|Charging|real||
|LifetimeEnergyChargedKwh|261|Charging|real||
|LifetimeEnergyGainedRegen|134|Charging|real||
|LifetimeEnergyUsed|102|Charging|real||
|LifetimeEnergyUsedDrive|103|Driving|real||
|LightsHazardsActive|239|Vehicle State|boolean||
|LightsHighBeams|241|Vehicle State|boolean||
|LightsTurnSignal|240|Vehicle State|TurnSignalState enum||
|LocatedAtFavorite|231|Location|boolean||
|LocatedAtHome|229|Location|boolean||
|LocatedAtWork|230|Location|boolean||
|Location|21|Location|Location|drive_state.latitude, drive_state.longitude|
|Locked|59|Safety|boolean|vehicle_state.locked|
|LongitudinalAcceleration|99|Driving|real||
|MaxSpeedToReachDestinationMph|265|Location|real||
|MediaAudioVolume|244|Media|real|media_info.audio_volume|
|MediaAudioVolumeIncrement|251|Media|real|media_info.audio_volume_increment|
|MediaAudioVolumeMax|252|Media|real|media_info.audio_volume_max|
|MediaNowPlayingAlbum|249|Media|string|media_info.now_playing_album|
|MediaNowPlayingArtist|247|Media|string|media_info.now_playing_artist|
|MediaNowPlayingDuration|245|Media|integer|media_info.now_playing_duration|
|MediaNowPlayingElapsed|246|Media|integer|media_info.now_playing_elapsed|
|MediaNowPlayingStation|250|Media|string|media_info.now_playing_station|
|MediaNowPlayingTitle|248|Media|string|media_info.now_playing_title|
|MediaPlaybackSource|243|Media|string|media_info.now_playing_source|
|MediaPlaybackStatus|242|Media|MediaStatus enum|media_info.media_playback_status|
|MilesSinceReset|258|Safety|real||
|MilesToArrival|109|Location|real|drive_state.active_route_miles_to_arrival|
|MinutesToArrival|110|Location|real|drive_state.active_route_minutes_to_arrival|
|ModuleTempMax|29|Charging|real||
|ModuleTempMin|31|Charging|real||
|NominalFullPackEnergyKwh|263|Charging|real||
|NotEnoughPowerToHeat|56|Charging|boolean|charge_state.not_enough_power_to_heat|
|NumBrickVoltageMax|24|Charging|integer||
|NumBrickVoltageMin|26|Charging|integer||
|NumModuleTempMax|28|Charging|integer||
|NumModuleTempMin|30|Charging|integer||
|Odometer|5|Vehicle State|real|vehicle_state.odometer|
|OffroadLightbarPresent|205|Vehicle Configuration|boolean||
|OriginLocation|111|Location|Location||
|OutsideTemp|86|Climate|real|climate_state.outside_temp|
|PackCurrent|7|Charging|real||
|PackVoltage|6|Charging|real||
|PairedPhoneKeyAndKeyFobQty|125|Vehicle State|integer||
|PassengerSeatBelt|95|Safety|BuckleStatus enum||
|PedalPosition|12|Driving|real||
|PinToDriveEnabled|124|Safety|boolean||
|PowerTransferStatus|273|Charging|PowerTransferStatusValue enum||
|PowershareHoursLeft|206|Charging|integer||
|PowershareInstantaneousPowerKW|207|Charging|real||
|PowershareStatus|208|Charging|PowershareState enum||
|PowershareStopReason|209|Charging|PowershareStopReasonStatus enum||
|PowershareType|210|Charging|PowershareTypeStatus enum||
|PreconditioningEnabled|47|Charging|boolean|charge_state.preconditioning_enabled|
|RatedRange|32|Charging|real|charge_state.battery_range|
|RdWindow|62|Vehicle State|WindowState enum|vehicle_state.rd_window|
|RearDefrostEnabled|255|Climate|boolean|climate_state.is_rear_defroster_on|
|RearDisplayHvacEnabled|211|Climate|boolean||
|RearSeatHeaters|212|Vehicle Configuration|string|vehicle_config.rear_seat_heaters|
|RemoteStartActive|268|Vehicle State|boolean|vehicle_state.remote_start|
|RemoteStartEnabled|213|Vehicle Configuration|boolean|vehicle_state.remote_start_enabled|
|RightHandDrive|214|Vehicle Configuration|boolean|vehicle_config.rhd|
|RollingResistanceCoefficient|275|Driving|real||
|RoofColor|116|Vehicle Configuration|string|vehicle_config.roof_color|
|RouteLastUpdated|107|Location|time||
|RouteLine|108|Location|string||
|RouteTrafficMinutesDelay|215|Driving|real|drive_state.active_route_traffic_minutes_delay|
|RpWindow|63|Vehicle State|WindowState enum|vehicle_state.rp_window|
|ScheduledChargingMode|48|Charging|ScheduledChargingModeValue enum|charge_state.scheduled_charging_mode|
|ScheduledChargingPending|45|Charging|boolean|charge_state.scheduled_charging_pending|
|ScheduledChargingStartTime|44|Charging|timestamp|charge_state.scheduled_charging_start_time|
|SeatHeaterLeft|87|Climate|integer|climate_state.seat_heater_left|
|SeatHeaterRearCenter|91|Climate|integer|climate_state.seat_heater_rear_center|
|SeatHeaterRearLeft|89|Climate|integer|climate_state.seat_heater_rear_left|
|SeatHeaterRearRight|90|Climate|integer|climate_state.seat_heater_rear_right|
|SeatHeaterRight|88|Climate|integer|climate_state.seat_heater_right|
|SeatVentEnabled|254|Climate|boolean||
|SelfDrivingMilesSinceReset|259|Safety|real||
|SelfDrivingSoftwareVersion|278|Vehicle State|string||
|SemiCruiseActive|280|Driving|boolean||
|SemiCruiseSpeedLimitMph|269|Driving|real||
|SemiTrailerLatched|279|Vehicle State|boolean||
|SemiVehicleMassKg|277|Driving|integer||
|SemitruckPassengerSeatFoldPosition|97|Vehicle State|enum||
|SemitruckTpmsPressureRe1L0|73|Service|real||
|SemitruckTpmsPressureRe1L1|74|Service|real||
|SemitruckTpmsPressureRe1R0|75|Service|real||
|SemitruckTpmsPressureRe1R1|76|Service|real||
|SemitruckTpmsPressureRe2L0|77|Service|real||
|SemitruckTpmsPressureRe2L1|78|Service|real||
|SemitruckTpmsPressureRe2R0|79|Service|real||
|SemitruckTpmsPressureRe2R1|80|Service|real||
|SemitruckTractorParkBrakeStatus|104|Vehicle State|enum||
|SemitruckTrailerParkBrakeStatus|105|Vehicle State|enum||
|SentryMode|65|Vehicle State|SentryModeState enum|vehicle_state.sentry_mode|
|ServiceMode|159|Vehicle State|boolean|vehicle_state.service_mode|
|Setting24HourTime|234|User Preference|boolean|gui_settings.gui_24_hour_time|
|SettingChargeUnit|236|User Preference|ChargeUnitPreference enum|gui_settings.gui_charge_rate_units|
|SettingDistanceUnit|232|User Preference|DistanceUnit enum|gui_settings.gui_distance_units|
|SettingTemperatureUnit|233|User Preference|TemperatureUnit enum|gui_settings.gui_temperature_units|
|SettingTirePressureUnit|235|User Preference|PressureUnit enum|gui_settings.gui_tirepressure_units|
|Soc|8|Charging|real|charge_state.usable_battery_level|
|SoftwareUpdateAvailable|266|Vehicle State|boolean||
|SoftwareUpdateDownloadPercentComplete|216|Vehicle State|integer|vehicle_state.software_update.download_perc|
|SoftwareUpdateExpectedDurationMinutes|217|Vehicle State|integer|vehicle_state.software_update.expected_duration_sec|
|SoftwareUpdateInProgress|267|Vehicle State|boolean||
|SoftwareUpdateInstallationPercentComplete|218|Vehicle State|integer|vehicle_state.software_update.install_perc|
|SoftwareUpdateScheduledStartTime|219|Vehicle State|timestamp|vehicle_state.software_update.scheduled_time_ms|
|SoftwareUpdateVersion|220|Vehicle State|string|vehicle_state.software_update.version|
|SpeedLimitMode|66|Vehicle State|boolean|vehicle_state.speed_limit_mode.active|
|SpeedLimitWarning|129|Safety|SpeedAssistLevel enum||
|SunroofInstalled|253|Vehicle Configuration|SunroofInstalledState enum|vehicle_config.sun_roof_installed|
|SuperchargerSessionTripPlanner|57|Charging|boolean|charge_state.supercharger_session_trip_planner|
|TimeToFullCharge|43|Charging|real|charge_state.minutes_to_full_charge, charge_state.time_to_full_charge|
|TonneauOpenPercent|221|Vehicle State|real||
|TonneauPosition|222|Vehicle State|TonneauPositionState enum||
|TonneauTentMode|223|Vehicle State|TonneauTentModeState enum||
|TpmsHardWarnings|224|Service|TireLocation enum|vehicle_state.tpms_hard_warning_fl, vehicle_state.tpms_hard_warning_fr, vehicle_state.tpms_hard_warning_rl, vehicle_state.tpms_hard_warning_rr|
|TpmsLastSeenPressureTimeFl|81|Service|timestamp|vehicle_state.tpms_last_seen_pressure_time_fl|
|TpmsLastSeenPressureTimeFr|82|Service|timestamp|vehicle_state.tpms_last_seen_pressure_time_fr|
|TpmsLastSeenPressureTimeRl|83|Service|timestamp|vehicle_state.tpms_last_seen_pressure_time_rl|
|TpmsLastSeenPressureTimeRr|84|Service|timestamp|vehicle_state.tpms_last_seen_pressure_time_rr|
|TpmsPressureFl|69|Service|real|vehicle_state.tpms_pressure_fl|
|TpmsPressureFr|70|Service|real|vehicle_state.tpms_pressure_fr|
|TpmsPressureRl|71|Service|real|vehicle_state.tpms_pressure_rl|
|TpmsPressureRr|72|Service|real|vehicle_state.tpms_pressure_fr|
|TpmsSoftWarnings|225|Service|TireLocation enum|vehicle_state.tpms_soft_warning_fl, vehicle_state.tpms_soft_warning_fr, vehicle_state.tpms_soft_warning_rl, vehicle_state.tpms_soft_warning_rr|
|Trim|114|Vehicle Configuration|string|vehicle_config.trim_badging|
|ValetModeEnabled|226|Vehicle State|boolean|vehicle_state.valet_mode|
|VehicleName|64|Vehicle Configuration|string|vehicle_state.vehicle_name|
|VehicleSpeed|4|Driving|real|drive_state.speed|
|Version|68|Vehicle Configuration|string|vehicle_state.car_version|
|WheelType|227|Vehicle Configuration|string|vehicle_config.wheel_type|
|WiperHeatEnabled|228|Climate|boolean|climate_state.wiper_blade_heater|
